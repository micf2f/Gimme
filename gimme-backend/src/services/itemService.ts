import type { Types } from 'mongoose'
import { ITEMS_PER_WISHLIST } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import type { WishPart } from '../mail/templates/themedLayout.js'
import { Item, type ItemDoc, LIST_ORDER } from '../models/item.js'
import { Wishlist } from '../models/wishlist.js'
import type { CreateItemInput, DeleteItemInput, ReorderItemsInput, UpdateItemInput } from '../validation/itemSchemas.js'
import { deleteImage, type ImageSource, saveImage, type SavedImage } from './imageService.js'
import { endReservations, notifyGuestWishUpdated, prepareGuestWishRemoved } from './reservationService.js'
import { getMyWishlistDoc } from './wishlistService.js'

/** The owner and guests only learn *that* a wish is reserved, never who reserved it */
export const toItemDto = (item: ItemDoc) => ({
  id: item._id.toString(),
  title: item.title,
  url: item.url ?? null,
  altUrl: item.altUrl ?? null,
  // Under the API (/api); null = no photo
  imagePath: item.imageId ? `/images/${item.imageId.toString()}` : null,
  imageAspect: item.imageId ? item.imageAspect ?? null : null,
  price: item.price ? { amount: item.price.amount, currency: item.price.currency } : null,
  note: item.note ?? null,
  isReserved: item.reservation != null,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
})

const notFound = () => new AppError(404, 'wishNotFound', 'Item not found')

const freeSlot = (wishlistId: Types.ObjectId) =>
  Wishlist.updateOne({ _id: wishlistId, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** What the owner's edit changed, for the guest's "wish was updated" email (the name never changes) */
const changedParts = (before: ItemDoc, after: ItemDoc) =>
  (['imageId', 'price', 'url', 'altUrl', 'note'] as const)
    .filter(field => !same(before[field], after[field]))
    .map((field): WishPart => field === 'imageId' ? 'photo' : field)

/** An uploaded / pasted file, or a link the server downloads (itemBody rejects both at once) */
const imageSource = (file: Buffer | undefined, imageUrl: string | null | undefined): ImageSource | null =>
  file ? { kind: 'file', buffer: file } : imageUrl ? { kind: 'url', url: imageUrl } : null

export const listMyItems = async (ownerId: string) => {
  const wishlist = await getMyWishlistDoc(ownerId)
  const items = await Item.find({ wishlistId: wishlist._id, archivedAt: null }).sort(LIST_ORDER).lean<ItemDoc[]>()
  return { items: items.map(toItemDto), limit: ITEMS_PER_WISHLIST }
}

/** `ids` = the whole active list in the new order. A wish added / removed meanwhile (another tab) → 409. */
export const reorderItems = async (ownerId: string, { ids }: ReorderItemsInput) => {
  const wishlist = await getMyWishlistDoc(ownerId)
  const current = await Item.find({ wishlistId: wishlist._id, archivedAt: null }).select('_id').lean()
  const known = new Set(current.map(item => item._id.toString()))
  if (ids.length !== known.size || new Set(ids).size !== ids.length || !ids.every(id => known.has(id))) {
    throw new AppError(409, 'listChanged', 'Your list has changed meanwhile. Reload the page and try again')
  }
  await Item.bulkWrite(ids.map((id, index) => ({
    updateOne: {
      filter: { _id: id, wishlistId: wishlist._id, archivedAt: null },
      update: { $set: { position: index } },
    },
  })))
  return listMyItems(ownerId)
}

export const createItem = async (ownerId: string, input: CreateItemInput, file?: Buffer) => {
  const wishlist = await getMyWishlistDoc(ownerId)

  // One atomic update takes a slot, so parallel requests can't push the list past the limit
  const slot = await Wishlist.updateOne(
    { _id: wishlist._id, itemCount: { $lt: ITEMS_PER_WISHLIST } },
    { $inc: { itemCount: 1 } },
  )
  if (slot.modifiedCount === 0) {
    throw new AppError(409, 'wishLimit', `A wishlist can have at most ${ITEMS_PER_WISHLIST} items`, { max: ITEMS_PER_WISHLIST })
  }

  let image: SavedImage | null = null
  try {
    const source = imageSource(file, input.imageUrl)
    if (source) {
      image = await saveImage(ownerId, source)
    }
    const item = await Item.create({
      wishlistId: wishlist._id,
      ownerId,
      title: input.title,
      url: input.url ?? null,
      altUrl: input.altUrl ?? null,
      imageId: image?.id ?? null,
      imageAspect: image?.aspect ?? null,
      price: input.price ?? null,
      note: input.note ?? null,
    })
    return toItemDto(item.toObject())
  } catch (error) {
    await freeSlot(wishlist._id)
    await deleteImage(image?.id)
    throw error
  }
}

/**
 * Reserved wishes (the guest may already be buying it): the name is locked, and so is the link once there is one
 * (an empty link can be filled in once); `altUrl` takes a new link. The guest gets the new card afterwards.
 */
export const updateItem = async (ownerId: string, itemId: string, input: UpdateItemInput, file?: Buffer) => {
  const current = await Item.findOne({ _id: itemId, ownerId, archivedAt: null }).lean<ItemDoc>()
  if (!current) {
    throw notFound()
  }

  const titleChanges = input.title !== undefined && input.title !== current.title
  const urlChanges = input.url !== undefined && !same(input.url, current.url)
  // Before downloading a photo for nothing
  if (current.reservation && titleChanges) {
    throw new AppError(409, 'reservedNameLocked', 'The name of a reserved wish can’t be changed')
  }
  if (current.reservation && urlChanges && current.url) {
    throw new AppError(409, 'reservedLinkLocked', 'The link of a reserved wish can’t be changed. Add an alternative link instead')
  }

  const changes: Record<string, unknown> = {}
  if (titleChanges) changes.title = input.title
  if (urlChanges) changes.url = input.url
  if (input.altUrl !== undefined) changes.altUrl = input.altUrl
  if (input.note !== undefined) changes.note = input.note
  if (input.price !== undefined) changes.price = input.price

  const source = imageSource(file, input.imageUrl)
  const newImage = source ? await saveImage(ownerId, source) : null
  if (newImage || input.removeImage) {
    changes.imageId = newImage?.id ?? null
    changes.imageAspect = newImage?.aspect ?? null
  }

  // The lock rules must still hold at write time: a guest may reserve while the photo is processed
  const filter: Record<string, unknown> = { _id: itemId, ownerId, archivedAt: null }
  if (titleChanges || urlChanges) {
    if (current.reservation) {
      filter.url = null // a reserved wish's first link: only while it still has none
    } else {
      filter.reservation = null // a free wish's name / link: only while it's still free
    }
  }

  const updated = await Item.findOneAndUpdate(filter, { $set: changes }, { returnDocument: 'after', runValidators: true })
    .lean<ItemDoc>()
    .catch(async (error) => {
      await deleteImage(newImage?.id)
      throw error
    })
  if (!updated) {
    await deleteImage(newImage?.id)
    throw await Item.exists({ _id: itemId, ownerId, archivedAt: null })
      ? new AppError(409, 'wishJustReserved', 'A guest has just reserved this wish. Reload the page and try again')
      : notFound()
  }

  // The old photo goes only after the item stopped pointing at it
  if (current.imageId && !current.imageId.equals(updated.imageId ?? undefined)) {
    await deleteImage(current.imageId)
  }
  if (updated.reservation) {
    notifyGuestWishUpdated(updated, changedParts(current, updated))
  }
  return toItemDto(updated)
}

/**
 * Removing always gives a reason (a free wish may skip it): gifted = archived (leaves the lists and the 30-item
 * count; the guest's cancel link then says "already gifted"), changed_mind = deleted, its guest is emailed.
 */
export const deleteItem = async (ownerId: string, itemId: string, { reason }: DeleteItemInput = {}) => {
  const active = { _id: itemId, ownerId, archivedAt: null }
  const item = reason === 'gifted'
    ? await Item.findOneAndUpdate(active, { $set: { archivedAt: new Date(), archivedReason: 'gifted' } }, { returnDocument: 'after' }).lean<ItemDoc>()
    // Without a reason only a free wish goes: "is it reserved?" and the delete are one atomic step
    : await Item.findOneAndDelete(reason ? active : { ...active, reservation: null }).lean<ItemDoc>()
  if (!item) {
    if (!reason && await Item.exists(active)) {
      throw new AppError(409, 'removeReasonRequired', 'This wish is reserved by a guest. Choose why you’re removing it')
    }
    throw notFound()
  }

  await freeSlot(item.wishlistId)
  await endReservations(item)
  if (reason === 'gifted') return

  // The guest's email shows the photo, so it's read before the photo is deleted
  const sendRemovedEmail = await prepareGuestWishRemoved(item)
  await deleteImage(item.imageId)
  sendRemovedEmail()
}

/** Account deletion (photos go with deleteImagesByOwner) */
export const deleteItemsByOwner = async (ownerId: Types.ObjectId | string) => {
  await Item.deleteMany({ ownerId })
}
