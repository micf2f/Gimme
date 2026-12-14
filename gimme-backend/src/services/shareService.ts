import { languageOf } from '../config/languages.js'
import { DEFAULT_THEME, type ThemeId } from '../config/themes.js'
import { AppError } from '../errors/AppError.js'
import { Item, type ItemDoc, LIST_ORDER } from '../models/item.js'
import { User } from '../models/user.js'
import { Wishlist } from '../models/wishlist.js'
import { toItemDto } from './itemService.js'

// nanoid alphabet: anything else can't be a share slug, so the DB isn't asked
const SLUG_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

export const wishlistNotFound = () => new AppError(404, 'wishlistNotFound', 'Wishlist not found')

export const findWishlistBySlug = async (slug: string) => {
  const wishlist = SLUG_PATTERN.test(slug) && await Wishlist.findOne({ shareSlug: slug }).lean()
  if (!wishlist) {
    throw wishlistNotFound()
  }
  return wishlist
}

/** What guests see of the owner: nickname, theme and language. Never the email or id. */
export const ownerLook = (owner: { nickname: string, theme?: ThemeId | null, language?: string | null }) => ({
  nickname: owner.nickname,
  theme: owner.theme ?? DEFAULT_THEME,
  language: languageOf(owner.language),
})

const findOwnerLook = async (ownerId: unknown) => {
  const owner = await User.findById(ownerId).select('nickname theme language').lean()
  if (!owner) {
    throw wishlistNotFound()
  }
  return ownerLook(owner)
}

/** For the share link's preview picture */
export const getSharePreview = async (slug: string) => findOwnerLook((await findWishlistBySlug(slug)).ownerId)

export const getSharedWishlist = async (slug: string) => {
  const wishlist = await findWishlistBySlug(slug)
  const [owner, items] = await Promise.all([
    findOwnerLook(wishlist.ownerId),
    Item.find({ wishlistId: wishlist._id, archivedAt: null }).sort(LIST_ORDER).lean<ItemDoc[]>(),
  ])
  return {
    title: wishlist.title,
    ownerNickname: owner.nickname,
    theme: owner.theme,
    language: owner.language,
    items: items.map(toItemDto),
  }
}
