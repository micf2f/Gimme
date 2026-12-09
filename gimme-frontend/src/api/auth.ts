import type { LanguageId } from '../i18n/languages.ts'
import type { ThemeId } from '../theme/themes.ts'
import { request } from './client.ts'

export type User = {
  id: string
  email: string
  nickname: string
  /** Saved on the account (guests see the wishlist in it); null = never picked */
  theme: ThemeId | null
  /** The app's and the emails' language; guests see the wishlist in it too */
  language: LanguageId
  /** Confirmed through the link sent when notifications were first turned on */
  emailVerified: boolean
  /** The notifications switch. On + not verified = waiting for the confirm link */
  notifyReservations: boolean
  /** While waiting for the confirm link: no new link can be sent until then (ISO; first email + 1 resend a day) */
  newLinkAvailableAt: string | null
  /** While waiting: confirm links that can still be sent today */
  newLinksLeft: number
}

export type RegisterInput = { email: string, nickname: string, password: string, theme: ThemeId, language: LanguageId }

/** Settings saved on the account (send one or more) */
export type Preferences = { theme?: ThemeId, language?: LanguageId }
export type LoginInput = { email: string, password: string }

export const authApi = {
  register: (input: RegisterInput) => request<User>('/user', { method: 'POST', body: input }),
  login: (input: LoginInput) => request<User>('/user/login', { method: 'POST', body: input }),
  logout: () => request<{ message: string }>('/user/logout', { method: 'POST' }),
  me: () => request<User>('/user/me', { auth: true }),
  /** Send one or more fields */
  updateMe: (input: { nickname?: string } & Preferences) => request<User>('/user/me', { method: 'PATCH', body: input, auth: true }),
  /** 403 "Wrong password" if the password doesn't match */
  deleteMe: (password: string) =>
    request<{ message: string }>('/user/me', { method: 'DELETE', body: { password }, auth: true }),
  /**
   * Email notifications on / off. Turning on with an unconfirmed email sends a "confirm your email" link
   * (sending true again resends it; 429 once the daily limit is used, the switch still stays on).
   */
  setNotifications: (enabled: boolean) =>
    request<User>('/user/me/notifications', { method: 'PUT', body: { enabled }, auth: true }),
  /** Token from the "confirm your email" link; works logged in or not */
  verifyEmail: (token: string) =>
    request<{ notifyReservations: boolean }>('/user/email/verify', { method: 'POST', body: { token } }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/user/password/forgot', { method: 'POST', body: { email } }),
  resetPassword: (token: string, password: string) =>
    request<{ message: string }>('/user/password/reset', { method: 'POST', body: { token, password } }),
}
