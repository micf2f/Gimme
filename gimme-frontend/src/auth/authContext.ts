import { createContext, useContext } from 'react'
import type { LoginInput, RegisterInput, User } from '../api/auth.ts'
import type { ThemeId } from '../theme/themes.ts'

export type AuthStatus = 'loading' | 'authenticated' | 'guest'

export type AuthState = {
  status: AuthStatus
  user: User | null
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  updateNickname: (nickname: string) => Promise<void>
  /** Email notifications switch (may send a "confirm your email" link, see authApi.setNotifications) */
  setNotifications: (enabled: boolean) => Promise<void>
  /** Reloads the user from the server (e.g. after the email was confirmed from a link); quiet on failure */
  reloadUser: () => Promise<void>
  /** Saves the theme to the account in the background (latest choice wins; a failure keeps the local theme) */
  saveTheme: (theme: ThemeId) => void
  /** Permanently deletes the account (needs the current password), then logs out locally */
  deleteAccount: (password: string) => Promise<void>
  /** Forget the user locally (e.g. after a password reset, the backend already ended all sessions). */
  clearSession: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return ctx
}
