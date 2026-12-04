import type { Types } from 'mongoose'
import { ITEMS_PER_WISHLIST } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { Item, type ItemDoc } from '../models/item.js'
import { Wishlist } from '../models/wishlist.js'
import type { CreateItemInput, UpdateItemInput } from '../validation/itemSchemas.js'
import { deleteImage, type ImageSource, saveImage, type SavedImage } from './imageService.js'
import { deleteRequestsForItem } from './reservationService.js'
import { getMyWishlistDoc } from './wishlistService.js'

export type ItemDto = {
  id: string
  title: string
  url: string | null
  /** Path on this API, e.g. `/images/66f…`; null = no photo (frontend shows the theme placeholder) */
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
  imagePath: item.imageId ? `/images/${item.imageId.toString()}` : null,
  imageAspect: item.imageId ? item.imageAspect ?? null : null,
  price: item.price ? { amount: item.price.amount, currency: item.price.currency } : null,
  note: item.note ?? null,
  isReserved: item.reservation != null,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
})

const notFound = () => new AppError(404, 'Item not found')

/** For when a write filtered by `reservation: null` matched nothing: reserved (409) or gone (404)? */
const notFoundOrReserved = async (ownerId: string, itemId: string, action: 'changed' | 'deleted') => {
  if (await Item.exists({ _id: itemId, ownerId })) {
    return new AppError(409, `This item is reserved by a guest and can't be ${action}`)
  }
  return notFound()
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
  const items = await Item.find({ wishlistId: wishlist._id }).sort({ createdAt: -1, _id: -1 }).lean<ItemDoc[]>()
  return { items: items.map(toItemDto), limit: ITEMS_PER_WISHLIST }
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
    throw new AppError(409, `A wishlist can have at most ${ITEMS_PER_WISHLIST} items`)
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

/** Reserved items can't be changed at all (product rule); the check and the write are one atomic update */
export const updateItem = async (
  ownerId: string,
  itemId: string,
  input: UpdateItemInput,
  file?: Buffer,
): Promise<ItemDto> => {
  const current = await Item.findOne({ _id: itemId, ownerId }).select('imageId reservation').lean()
  if (!current) {
    throw notFound()
  }
  // Fail fast, before downloading/processing a photo for nothing
  if (current.reservation) {
    throw await notFoundOrReserved(ownerId, itemId, 'changed')
  }

  const changes: Record<string, unknown> = {}
  if (input.title !== undefined) changes.title = input.title
  if (input.url !== undefined) changes.url = input.url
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

  let updated: ItemDoc | null
  try {
    // reservation: null again: a guest may have reserved it while the photo was being processed
    updated = await Item.findOneAndUpdate(
      { _id: itemId, ownerId, reservation: null },
      { $set: changes },
      { returnDocument: 'after', runValidators: true },
    ).lean<ItemDoc>()
  } catch (error) {
    await deleteImage(newImage?.id)
    throw error
  }
  if (!updated) {
    await deleteImage(newImage?.id)
    throw await notFoundOrReserved(ownerId, itemId, 'changed')
  }

  // Old photo goes only after the item stopped pointing at it
  const oldImageId = current.imageId
  if (oldImageId && (!updated.imageId || !oldImageId.equals(updated.imageId))) {
    await deleteImage(oldImageId)
  }
  return toItemDto(updated)
}

export const deleteItem = async (ownerId: string, itemId: string) => {
  // reservation: null in the filter makes "is it reserved?" and the delete one atomic step
  const deleted = await Item.findOneAndDelete({ _id: itemId, ownerId, reservation: null })
  if (!deleted) {
    throw await notFoundOrReserved(ownerId, itemId, 'deleted')
  }

  await Wishlist.updateOne({ _id: deleted.wishlistId, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })
  await deleteRequestsForItem(deleted._id)
  await deleteImage(deleted.imageId)
}

/** Account deletion: every item of this user (photos are removed by deleteImagesByOwner) */
export const deleteItemsByOwner = async (ownerId: Types.ObjectId | string) => {
  await Item.deleteMany({ ownerId })
}
