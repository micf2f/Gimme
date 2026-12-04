import { createContext, useContext } from 'react'
import type { ThemeDef, ThemeId, ViewId } from './themes.ts'

export type AppSettings = {
  /** Theme on screen: the owner's on a shared wishlist, otherwise the visitor's own */
  theme: ThemeId
  themeDef: ThemeDef
  /** The visitor's own choice (localStorage; saved to the account when logged in) */
  ownTheme: ThemeId
  setTheme: (theme: ThemeId) => void
  /** Shared wishlist pages show the owner's theme without touching the visitor's own; null = back to own */
  setThemeOverride: (theme: ThemeId | null) => void
  /** True while a page forces its theme (the switcher is hidden then) */
  themeLocked: boolean
  view: ViewId
  setView: (view: ViewId) => void
}

export const SettingsContext = createContext<AppSettings | null>(null)

export function useAppSettings(): AppSettings {
  const ctx = useContext(SettingsContext)
  if (!ctx) {
    throw new Error('useAppSettings must be used inside <AppSettingsProvider>')
  }
  return ctx
}
