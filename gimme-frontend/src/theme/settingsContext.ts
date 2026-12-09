import { createContext, useContext } from 'react'
import type { LanguageId } from '../i18n/languages.ts'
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
  /** Language on screen: works like the theme (the owner's on a shared wishlist, otherwise the visitor's own) */
  language: LanguageId
  /** The visitor's own language (localStorage; saved to the account when logged in) */
  ownLanguage: LanguageId
  setLanguage: (language: LanguageId) => void
  /** Shared wishlist pages show the owner's language, never stored; null = back to own */
  setLanguageOverride: (language: LanguageId | null) => void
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
