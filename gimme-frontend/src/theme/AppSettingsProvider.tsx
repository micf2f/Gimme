import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { SettingsContext } from './settingsContext.ts'
import { getTheme, themeIds, viewIds, type ThemeId, type ViewId } from './themes.ts'

const THEME_KEY = 'gimme:theme'
const VIEW_KEY = 'gimme:view'

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return allowed.includes(value as T) ? (value as T) : fallback
  } catch {
    return fallback
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage unavailable (private mode etc.) — settings just won't persist
  }
}

export default function AppSettingsProvider({ children }: { children: ReactNode }) {
  // 'mono' = Minimalistic, the default (same as the backend's DEFAULT_THEME)
  const [ownTheme, setTheme] = useState<ThemeId>(() => readStored(THEME_KEY, themeIds, 'mono'))
  const [themeOverride, setThemeOverride] = useState<ThemeId | null>(null)
  const [view, setView] = useState<ViewId>(() => readStored(VIEW_KEY, viewIds, 'photo'))
  const theme = themeOverride ?? ownTheme

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Only the visitor's own choice is remembered, never a shared page's theme
  useEffect(() => {
    store(THEME_KEY, ownTheme)
  }, [ownTheme])

  useEffect(() => {
    store(VIEW_KEY, view)
  }, [view])

  const value = useMemo(
    () => ({
      theme,
      themeDef: getTheme(theme),
      ownTheme,
      setTheme,
      setThemeOverride,
      themeLocked: themeOverride !== null,
      view,
      setView,
    }),
    [theme, ownTheme, themeOverride, view],
  )

  return <SettingsContext value={value}>{children}</SettingsContext>
}
