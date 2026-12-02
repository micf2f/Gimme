import type { Types } from 'mongoose'
import { Wishlist } from '../models/wishlist.js'

export type WishlistDto = { id: string, title: string, shareSlug: string }

const toDto = (wishlist: { _id: Types.ObjectId, title: string, shareSlug: string }): WishlistDto => ({
  id: wishlist._id.toString(),
  title: wishlist.title,
  shareSlug: wishlist.shareSlug,
})

export const createDefaultWishlist = async (ownerId: Types.ObjectId | string) => {
  return Wishlist.create({ ownerId })
}

/**
 * The user's wishlist document (one per user for now: the oldest one).
 * Created on the fly if missing, so an account can never end up without a list.
 */
export const getMyWishlistDoc = async (ownerId: string) => {
  return await Wishlist.findOne({ ownerId }).sort({ createdAt: 1 })
    ?? await createDefaultWishlist(ownerId)
}

export const getMyWishlist = async (ownerId: string): Promise<WishlistDto> => {
  return toDto(await getMyWishlistDoc(ownerId))
}

/** Account deletion. Items and images are deleted before this (see userService.deleteAccount). */
export const deleteWishlistsByOwner = async (ownerId: Types.ObjectId | string) => {
  await Wishlist.deleteMany({ ownerId })
}
