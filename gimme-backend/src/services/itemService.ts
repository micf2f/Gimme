import type { Types } from 'mongoose'
import { ITEMS_PER_WISHLIST } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { Item, type ItemDoc, LIST_ORDER } from '../models/item.js'
import { Wishlist } from '../models/wishlist.js'
import type { WishPart } from '../mail/templates/themedLayout.js'
import type { CreateItemInput, DeleteItemInput, ReorderItemsInput, UpdateItemInput } from '../validation/itemSchemas.js'
import { deleteImage, type ImageSource, saveImage, type SavedImage } from './imageService.js'
import {
  deleteRequestsForItem,
  notifyGuestWishUpdated,
  prepareGuestWishRemoved,
  releaseReservation,
} from './reservationService.js'
import { getMyWishlistDoc } from './wishlistService.js'

export type ItemDto = {
  id: string
  title: string
  url: string | null
  /** Second link, added when the main one became locked by a reservation (see updateItem) */
  altUrl: string | null
  /** Path under the API (/api), e.g. `/images/66f…`; null = no photo (frontend shows the theme placeholder) */
  imagePath: string | null
  /** Photo height / width (e.g. 1.25 = portrait); null when there's no photo */
  imageAspect: number | null
  price: { amount: number, currency: string } | null
  note: string | null
  isReserved: boolean
  createdAt: string
  updatedAt: string
}

// The owner only learns *that* an item is reserved, never who reserved it
export const toItemDto = (item: ItemDoc): ItemDto => ({
  id: item._id.toString(),
  title: item.title,
  url: item.url ?? null,
  altUrl: item.altUrl ?? null,
  imagePath: item.imageId ? `/images/${item.imageId.toString()}` : null,
  imageAspect: item.imageId ? item.imageAspect ?? null : null,
  price: item.price ? { amount: item.price.amount, currency: item.price.currency } : null,
  note: item.note ?? null,
  isReserved: item.reservation != null,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
})

const notFound = () => new AppError(404, 'wishNotFound', 'Item not found')

/** A write whose lock filter matched nothing: a guest reserved the wish meanwhile (409), or it's gone (404) */
const notFoundOrJustReserved = async (ownerId: string, itemId: string) => {
  if (await Item.exists({ _id: itemId, ownerId, archivedAt: null })) {
    return new AppError(409, 'wishJustReserved', 'A guest has just reserved this wish. Reload the page and try again')
  }
  return notFound()
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** What the owner's edit changed, for the guest's "wish was updated" email (the name never changes) */
const changedParts = (before: ItemDoc, after: ItemDoc): WishPart[] => {
  const parts: WishPart[] = []
  if (!same(before.imageId?.toString(), after.imageId?.toString())) parts.push('photo')
  if (!same(before.price && { a: before.price.amount, c: before.price.currency }, after.price && { a: after.price.amount, c: after.price.currency })) parts.push('price')
  if (!same(before.url, after.url)) parts.push('url')
  if (!same(before.altUrl, after.altUrl)) parts.push('altUrl')
  if (!same(before.note, after.note)) parts.push('note')
  return parts
}

/** Image from the request: an uploaded/pasted file wins over `imageUrl` (itemBody rejects sending both) */
const pickImageSource = (file: Buffer | undefined, imageUrl: string | null | undefined): ImageSource | null => {
  if (file) {
    return { kind: 'file', buffer: file }
  }
  if (imageUrl) {
    return { kind: 'url', url: imageUrl }
  }
  return null
}

export const listMyItems = async (ownerId: string) => {
  const wishlist = await getMyWishlistDoc(ownerId)
  const items = await Item.find({ wishlistId: wishlist._id, archivedAt: null }).sort(LIST_ORDER).lean<ItemDoc[]>()
  return { items: items.map(toItemDto), limit: ITEMS_PER_WISHLIST }
}

/**
 * Drag-and-drop: `ids` is the owner's whole list (active wishes) in the new order. It must hold exactly the
 * wishes the list has now; if a wish was added or removed meanwhile (another tab), nothing changes (409).
 */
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

export const createItem = async (ownerId: string, input: CreateItemInput, file?: Buffer): Promise<ItemDto> => {
  const wishlist = await getMyWishlistDoc(ownerId)

  // Take a slot first: one atomic update, so parallel requests can't push the list past the limit.
  // Wishlists created before items existed have no itemCount yet: treat them as 0.
  const slot = await Wishlist.updateOne(
    {
      _id: wishlist._id,
      $or: [{ itemCount: { $lt: ITEMS_PER_WISHLIST } }, { itemCount: { $exists: false } }],
    },
    { $inc: { itemCount: 1 } },
  )
  if (slot.modifiedCount === 0) {
    throw new AppError(409, 'wishLimit', `A wishlist can have at most ${ITEMS_PER_WISHLIST} items`, { max: ITEMS_PER_WISHLIST })
  }

  let image: SavedImage | null = null
  try {
    const source = pickImageSource(file, input.imageUrl)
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
    // Give the slot back and drop the orphan image (bad image link, invalid file, DB error...)
    await Wishlist.updateOne({ _id: wishlist._id, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })
    await deleteImage(image?.id)
    throw error
  }
}

/**
 * Free wishes: everything can change. Reserved wishes (the guest may already be buying it): the name is locked,
 * and so is the link once there is one (an empty link can be filled in once); `altUrl` takes a new link.
 * After saving, the guest who reserved it gets the new card with the changed parts marked.
 */
export const updateItem = async (
  ownerId: string,
  itemId: string,
  input: UpdateItemInput,
  file?: Buffer,
): Promise<ItemDto> => {
  const current = await Item.findOne({ _id: itemId, ownerId, archivedAt: null }).lean<ItemDoc>()
  if (!current) {
    throw notFound()
  }

  const titleChanges = input.title !== undefined && input.title !== current.title
  const urlChanges = input.url !== undefined && !same(input.url, current.url)
  // Fail fast, before downloading/processing a photo for nothing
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

  const source = pickImageSource(file, input.imageUrl)
  let newImage: SavedImage | null = null
  if (source) {
    newImage = await saveImage(ownerId, source)
    changes.imageId = newImage.id
    changes.imageAspect = newImage.aspect
  } else if (input.removeImage) {
    changes.imageId = null
    changes.imageAspect = null
  }

  // The lock rules must still hold at write time (a guest may reserve while the photo is processed)
  const filter: Record<string, unknown> = { _id: itemId, ownerId, archivedAt: null }
  if (titleChanges || urlChanges) {
    if (current.reservation) {
      filter.url = null // the first link of a reserved wish: only while it still has none
    } else {
      filter.reservation = null // name / link of a free wish: only while it's still free
    }
  }

  let updated: ItemDoc | null
  try {
    updated = await Item.findOneAndUpdate(filter, { $set: changes }, { returnDocument: 'after', runValidators: true }).lean<ItemDoc>()
  } catch (error) {
    await deleteImage(newImage?.id)
    throw error
  }
  if (!updated) {
    await deleteImage(newImage?.id)
    throw await notFoundOrJustReserved(ownerId, itemId)
  }

  // Old photo goes only after the item stopped pointing at it
  const oldImageId = current.imageId
  if (oldImageId && (!updated.imageId || !oldImageId.equals(updated.imageId))) {
    await deleteImage(oldImageId)
  }

  if (updated.reservation) {
    notifyGuestWishUpdated(updated, changedParts(current, updated))
  }
  return toItemDto(updated)
}

/**
 * A free wish is simply deleted. A reserved one needs a reason:
 * - gifted: moves to the archive (leaves both lists and the 30-item count; the guest's cancel link then says
 *   "already gifted"), no email. Also allowed for a free wish.
 * - changed_mind: deleted, and the guest gets a "wish removed" email with its card.
 * Either way the guest's reservation slot comes back.
 */
export const deleteItem = async (ownerId: string, itemId: string, { reason }: DeleteItemInput = {}) => {
  const active = { _id: itemId, ownerId, archivedAt: null }

  if (reason === 'gifted') {
    const archived = await Item.findOneAndUpdate(
      active,
      { $set: { archivedAt: new Date(), archivedReason: 'gifted' } },
      { returnDocument: 'after' },
    ).lean<ItemDoc>()
    if (!archived) {
      throw notFound()
    }
    await Wishlist.updateOne({ _id: archived.wishlistId, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })
    await deleteRequestsForItem(archived._id)
    await releaseReservation(archived)
    return
  }

  // Without a reason only a free wish can go: "is it reserved?" and the delete are one atomic step
  const deleted = await Item.findOneAndDelete(reason ? active : { ...active, reservation: null }).lean<ItemDoc>()
  if (!deleted) {
    if (!reason && await Item.exists(active)) {
      throw new AppError(409, 'removeReasonRequired', 'This wish is reserved by a guest. Choose why you’re removing it')
    }
    throw notFound()
  }

  await Wishlist.updateOne({ _id: deleted.wishlistId, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })
  await deleteRequestsForItem(deleted._id)
  if (deleted.reservation) {
    await releaseReservation(deleted)
    // The email shows the photo, so it's read before the photo is deleted
    const sendRemovedEmail = await prepareGuestWishRemoved(deleted)
    await deleteImage(deleted.imageId)
    sendRemovedEmail()
    return
  }
  await deleteImage(deleted.imageId)
}

/** Account deletion: every item of this user (photos are removed by deleteImagesByOwner) */
export const deleteItemsByOwner = async (ownerId: Types.ObjectId | string) => {
  await Item.deleteMany({ ownerId })
}
