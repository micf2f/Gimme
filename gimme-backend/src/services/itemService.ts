import type { Types } from 'mongoose'
import { ITEMS_PER_WISHLIST } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { Item, type ItemDoc } from '../models/item.js'
import { Wishlist } from '../models/wishlist.js'
import type { CreateItemInput, UpdateItemInput } from '../validation/itemSchemas.js'
import { deleteImage, type ImageSource, saveImage } from './imageService.js'
import { getMyWishlistDoc } from './wishlistService.js'

export type ItemDto = {
  id: string
  title: string
  url: string | null
  /** Path on this API, e.g. `/images/66f…`; null = no photo (frontend shows the theme placeholder) */
  imagePath: string | null
  price: { amount: number, currency: string } | null
  note: string | null
  isReserved: boolean
  createdAt: string
  updatedAt: string
}

// The owner only learns *that* an item is reserved, never who reserved it
const toDto = (item: ItemDoc): ItemDto => ({
  id: item._id.toString(),
  title: item.title,
  url: item.url ?? null,
  imagePath: item.imageId ? `/images/${item.imageId.toString()}` : null,
  price: item.price ? { amount: item.price.amount, currency: item.price.currency } : null,
  note: item.note ?? null,
  isReserved: item.reservation != null,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
})

const notFound = () => new AppError(404, 'Item not found')

/** Image from the request: an uploaded/pasted file wins over `imageUrl` (the controller rejects sending both) */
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
  return { items: items.map(toDto), limit: ITEMS_PER_WISHLIST }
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

  let imageId: Types.ObjectId | null = null
  try {
    const source = pickImageSource(file, input.imageUrl)
    if (source) {
      imageId = await saveImage(ownerId, source)
    }
    const item = await Item.create({
      wishlistId: wishlist._id,
      ownerId,
      title: input.title,
      url: input.url ?? null,
      imageId,
      price: input.price ?? null,
      note: input.note ?? null,
    })
    return toDto(item.toObject())
  } catch (error) {
    // Give the slot back and drop the orphan image (bad image link, invalid file, DB error...)
    await Wishlist.updateOne({ _id: wishlist._id, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })
    await deleteImage(imageId)
    throw error
  }
}

export const updateItem = async (
  ownerId: string,
  itemId: string,
  input: UpdateItemInput,
  file?: Buffer,
): Promise<ItemDto> => {
  const item = await Item.findOne({ _id: itemId, ownerId })
  if (!item) {
    throw notFound()
  }

  // Editing a reserved item is allowed (product rule); only deleting it is not
  if (input.title !== undefined) item.title = input.title
  if (input.url !== undefined) item.url = input.url
  if (input.note !== undefined) item.note = input.note
  if (input.price !== undefined) item.set('price', input.price)

  const oldImageId = item.imageId
  const source = pickImageSource(file, input.imageUrl)
  let newImageId: Types.ObjectId | null = null

  if (source) {
    newImageId = await saveImage(ownerId, source)
    item.imageId = newImageId
  } else if (input.removeImage) {
    item.imageId = null
  }

  try {
    await item.save()
  } catch (error) {
    await deleteImage(newImageId)
    throw error
  }

  // Old photo goes only after the item stopped pointing at it
  if (oldImageId && (!item.imageId || !oldImageId.equals(item.imageId))) {
    await deleteImage(oldImageId)
  }
  return toDto(item.toObject())
}

export const deleteItem = async (ownerId: string, itemId: string) => {
  // reservation: null in the filter makes "is it reserved?" and the delete one atomic step
  const deleted = await Item.findOneAndDelete({ _id: itemId, ownerId, reservation: null })

  if (!deleted) {
    if (await Item.exists({ _id: itemId, ownerId })) {
      throw new AppError(409, 'This item is reserved by a guest and can\'t be deleted')
    }
    throw notFound()
  }

  await Wishlist.updateOne({ _id: deleted.wishlistId, itemCount: { $gt: 0 } }, { $inc: { itemCount: -1 } })
  await deleteImage(deleted.imageId)
}

/** Account deletion: every item of this user (photos are removed by deleteImagesByOwner) */
export const deleteItemsByOwner = async (ownerId: Types.ObjectId | string) => {
  await Item.deleteMany({ ownerId })
}
