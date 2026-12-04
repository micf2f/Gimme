import type { ThemeId } from '../theme/themes.ts'
import { request } from './client.ts'

export type User = {
  id: string
  email: string
  nickname: string
  /** Saved on the account (guests see the wishlist in it); null = never picked */
  theme: ThemeId | null
}

export type RegisterInput = { email: string, nickname: string, password: string }
export type LoginInput = { email: string, password: string }

export const authApi = {
  register: (input: RegisterInput) => request<User>('/user', { method: 'POST', body: input }),
  login: (input: LoginInput) => request<User>('/user/login', { method: 'POST', body: input }),
  logout: () => request<{ message: string }>('/user/logout', { method: 'POST' }),
  me: () => request<User>('/user/me', { auth: true }),
  /** Send one or both fields */
  updateMe: (input: { nickname?: string, theme?: ThemeId }) => request<User>('/user/me', { method: 'PATCH', body: input, auth: true }),
  /** 403 "Wrong password" if the password doesn't match */
  deleteMe: (password: string) =>
    request<{ message: string }>('/user/me', { method: 'DELETE', body: { password }, auth: true }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/user/password/forgot', { method: 'POST', body: { email } }),
  resetPassword: (token: string, password: string) =>
    request<{ message: string }>('/user/password/reset', { method: 'POST', body: { token, password } }),
}
