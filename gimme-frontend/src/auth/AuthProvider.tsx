import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authApi, type LoginInput, type Preferences, type RegisterInput, type User } from '../api/auth.ts'
import { ApiError, setSessionExpiredHandler } from '../api/client.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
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

  const setNotifications = useCallback(async (enabled: boolean) => {
    try {
      applyUser(await authApi.setNotifications(enabled))
    } catch (error) {
      // 429 (daily limit of confirm emails): the switch was still saved as on, so show that
      if (enabled && error instanceof ApiError && error.status === 429) {
        setUser(current => current && { ...current, notifyReservations: true })
      }
      throw error
    }
  }, [applyUser])

  const reloadUser = useCallback(async () => {
    try {
      const me = await authApi.me()
      setUser(current => current?.id === me.id ? me : current)
    } catch {
      // Not logged in here, or offline: nothing to update
    }
  }, [])

  // Theme / language saves run one at a time and only the newest waiting choices are sent (merged), so quick
  // clicks through the themes can't land on the server out of order
  const prefsSave = useRef<{ running: boolean, next: Preferences | null }>({ running: false, next: null })
  const savePreferences = useCallback((preferences: Preferences) => {
    const queue = prefsSave.current
    queue.next = { ...queue.next, ...preferences }
    if (queue.running) return
    queue.running = true
    void (async () => {
      while (queue.next) {
        const next = queue.next
        queue.next = null
        try {
          const saved = await authApi.updateMe(next)
          // Don't bring a user back who logged out meanwhile
          setUser(current => current?.id === saved.id ? saved : current)
        } catch {
          // Offline etc.: it still applies on this device and is sent again with the next change
        }
      }
      queue.running = false
    })()
  }, [])

  // Right after login (or app start): the account's theme and language win over this device's. An account that
  // never picked a theme takes the one this device already shows. Runs once per user, not on every change.
  const { ownTheme, setTheme, setLanguage } = useAppSettings()
  const syncedUserId = useRef<string | null>(null)
  useEffect(() => {
    if (!user) {
      syncedUserId.current = null
      return
    }
    if (syncedUserId.current === user.id) return
    syncedUserId.current = user.id
    setLanguage(user.language)
    if (user.theme) {
      setTheme(user.theme)
    } else {
      savePreferences({ theme: ownTheme })
    }
  }, [user, ownTheme, setTheme, setLanguage, savePreferences])

  const deleteAccount = useCallback(async (password: string) => {
    await authApi.deleteMe(password)
    // The router then sends the (now) guest to the preview page
    applyUser(null)
  }, [applyUser])

  const clearSession = useCallback(() => applyUser(null), [applyUser])

  const value = useMemo(
    () => ({
      status,
      user,
      login,
      register,
      logout,
      updateNickname,
      setNotifications,
      reloadUser,
      savePreferences,
      deleteAccount,
      clearSession,
    }),
    [status, user, login, register, logout, updateNickname, setNotifications, reloadUser, savePreferences, deleteAccount, clearSession],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
