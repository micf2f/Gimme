import type { Types } from 'mongoose'
import { Wishlist } from '../models/wishlist.js'

export const createDefaultWishlist = (ownerId: Types.ObjectId | string) => Wishlist.create({ ownerId })

/** One list per user for now (the oldest); created on the fly if missing, so an account always has one */
export const getMyWishlistDoc = async (ownerId: string) =>
  await Wishlist.findOne({ ownerId }).sort({ createdAt: 1 }) ?? await createDefaultWishlist(ownerId)

export const getMyWishlist = async (ownerId: string) => {
  const { _id, title, shareSlug } = await getMyWishlistDoc(ownerId)
  return { id: _id.toString(), title, shareSlug }
}

export const deleteWishlistsByOwner = async (ownerId: Types.ObjectId | string) => {
  await Wishlist.deleteMany({ ownerId })
}
