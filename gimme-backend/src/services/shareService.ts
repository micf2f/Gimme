import { type LanguageId, languageOf } from '../config/languages.js'
import { DEFAULT_THEME, type ThemeId } from '../config/themes.js'
import { AppError } from '../errors/AppError.js'
import { Item, type ItemDoc, LIST_ORDER } from '../models/item.js'
import { User } from '../models/user.js'
import { Wishlist } from '../models/wishlist.js'
import { type ItemDto, toItemDto } from './itemService.js'

export type SharedWishlistDto = {
  title: string
  /** Display name for "Meow's wishlist". The owner's email and id are never sent to guests. */
  ownerNickname: string
  /** The owner's theme: guests can't change it */
  theme: ThemeId
  /** The owner's language: guests see the wishlist in it */
  language: LanguageId
  items: ItemDto[]
}

// nanoid alphabet; anything else can't be a share slug, so skip the DB lookup
const SLUG_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

const notFound = () => new AppError(404, 'wishlistNotFound', 'Wishlist not found')

/** The wishlist behind a share link, or 404 */
export const findWishlistBySlug = async (slug: string) => {
  if (!SLUG_PATTERN.test(slug)) {
    throw notFound()
  }
  const wishlist = await Wishlist.findOne({ shareSlug: slug }).lean()
  if (!wishlist) {
    throw notFound()
  }
  return wishlist
}

/** What the share link's preview picture shows (og:image): the owner's nickname, theme and language, no wishes */
export const getSharePreview = async (slug: string) => {
  const wishlist = await findWishlistBySlug(slug)
  const owner = await User.findById(wishlist.ownerId).select('nickname theme language').lean()
  if (!owner) {
    throw notFound()
  }
  return { nickname: owner.nickname, theme: owner.theme ?? DEFAULT_THEME, language: languageOf(owner.language) }
}

/** Public, read-only view of a wishlist by its share link */
export const getSharedWishlist = async (slug: string): Promise<SharedWishlistDto> => {
  const wishlist = await findWishlistBySlug(slug)

  const [owner, items] = await Promise.all([
    User.findById(wishlist.ownerId).select('nickname theme language').lean(),
    Item.find({ wishlistId: wishlist._id, archivedAt: null }).sort(LIST_ORDER).lean<ItemDoc[]>(),
  ])
  // Account deleted in between
  if (!owner) {
    throw notFound()
  }

  return {
    title: wishlist.title,
    ownerNickname: owner.nickname,
    theme: owner.theme ?? DEFAULT_THEME,
    language: languageOf(owner.language),
    // Same item shape the owner gets: `isReserved` only, never who reserved it
    items: items.map(toItemDto),
  }
}
