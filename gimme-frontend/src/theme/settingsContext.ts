import { createContext, useContext } from 'react'
import type { ThemeDef, ThemeId, ViewId } from './themes.ts'

export type AppSettings = {
  theme: ThemeId
  view: ViewId
  themeDef: ThemeDef
  setTheme: (theme: ThemeId) => void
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
