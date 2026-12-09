import type { LanguageId } from '../i18n/languages.ts'
import type { ThemeId } from '../theme/themes.ts'
import { request } from './client.ts'
import type { Item } from './items.ts'

/** What guests see through a share link (no account needed) */
export type SharedWishlist = {
  title: string
  /** For "Meow's wishlist" */
  ownerNickname: string
  /** The owner's theme; guests can't change it */
  theme: ThemeId
  /** The owner's language: guests see the wishlist in it */
  language: LanguageId
  /** Newest first; `isReserved` only, never who */
  items: Item[]
}

export const shareApi = {
  /** 404 "Wishlist not found": wrong link or the account was deleted */
  get: (slug: string) => request<SharedWishlist>(`/share/${encodeURIComponent(slug)}`),
}
