import { request } from './client.ts'

export type Wishlist = {
  id: string
  title: string
  /** Public id used in the guest share link */
  shareSlug: string
}

export const wishlistApi = {
  getMine: () => request<Wishlist>('/wishlist/me', { auth: true }),
}

/** Link guests open to see the wishlist (no account needed) */
export function shareUrl(wishlist: Wishlist): string {
  return `${window.location.origin}/share/${wishlist.shareSlug}`
}
