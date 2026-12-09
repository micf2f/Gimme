import type { LanguageId } from '../i18n/languages.ts'
import type { ThemeId } from '../theme/themes.ts'
import { request } from './client.ts'

/** What the confirm / cancel pages show afterwards */
export type ReservationResult = {
  itemTitle: string
  ownerNickname: string
  /** For "Open Meow's wishlist" */
  shareSlug: string
  /** The wishlist's theme: the confirm / cancel pages are shown in it, like the email */
  theme: ThemeId
  /** The owner's language: the pages are shown in it too, like the email */
  language: LanguageId
  /** Cancel link only: the owner already got this gift, so there's nothing to cancel */
  gifted: boolean
}

export const reservationsApi = {
  /**
   * Guest asks to reserve a wish → the backend emails a confirm link; nothing is held yet.
   * 409 already reserved, 403 own list (logged-in owner), 404 wish gone, 429 too many requests.
   */
  request: (slug: string, itemId: string, email: string) =>
    request<{ message: string }>(`/share/${encodeURIComponent(slug)}/items/${encodeURIComponent(itemId)}/reservation`, {
      method: 'POST',
      body: { email },
    }),
  /** From the confirm email link. The token works once. */
  confirm: (token: string) => request<ReservationResult>('/reservations/confirm', { method: 'POST', body: { token } }),
  /** Read-only: which wish a cancel link is for, shown before the guest clicks. 400 = already cancelled, `gifted` = done. */
  cancelInfo: (token: string) => request<ReservationResult>('/reservations/cancel/info', { method: 'POST', body: { token } }),
  /** From the "reserved for you" email. The token works once. */
  cancel: (token: string) => request<ReservationResult>('/reservations/cancel', { method: 'POST', body: { token } }),
}
