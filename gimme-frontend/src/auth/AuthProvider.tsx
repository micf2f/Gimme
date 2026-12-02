import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, type LoginInput, type RegisterInput, type User } from '../api/auth.ts'
import { setSessionExpiredHandler } from '../api/client.ts'
import { AuthContext, type AuthStatus } from './authContext.ts'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const applyUser = useCallback((next: User | null) => {
    setUser(next)
    setStatus(next ? 'authenticated' : 'guest')
  }, [])

  // On app start: valid cookie → logged in (the client refreshes an expired access token by itself)
  useEffect(() => {
    let cancelled = false
    authApi.me()
      .then((me) => {
        if (!cancelled) applyUser(me)
      })
      .catch(() => {
        if (!cancelled) applyUser(null)
      })
    return () => {
      cancelled = true
    }
  }, [applyUser])

  // Any protected request whose session can't be refreshed → treat as logged out
  useEffect(() => {
    setSessionExpiredHandler(() => applyUser(null))
    return () => setSessionExpiredHandler(null)
  }, [applyUser])

  const login = useCallback(async (input: LoginInput) => {
    applyUser(await authApi.login(input))
  }, [applyUser])

  const register = useCallback(async (input: RegisterInput) => {
    applyUser(await authApi.register(input))
  }, [applyUser])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      // Log out locally even if the request failed (e.g. offline)
      applyUser(null)
    }
  }, [applyUser])

  const updateNickname = useCallback(async (nickname: string) => {
    applyUser(await authApi.updateMe({ nickname }))
  }, [applyUser])

  const deleteAccount = useCallback(async (password: string) => {
    await authApi.deleteMe(password)
    // The router then sends the (now) guest to the preview page
    applyUser(null)
  }, [applyUser])

  const clearSession = useCallback(() => applyUser(null), [applyUser])

  const value = useMemo(
    () => ({ status, user, login, register, logout, updateNickname, deleteAccount, clearSession }),
    [status, user, login, register, logout, updateNickname, deleteAccount, clearSession],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
