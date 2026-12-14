import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LANGUAGE_KEY, storedLanguage, switchLanguage } from '../i18n/index.ts'
import type { LanguageId } from '../i18n/languages.ts'
import { readChoice, store } from '../utils/storage.ts'
import { SettingsContext } from './settingsContext.ts'
import { getTheme, themeIds, viewIds, type ThemeId, type ViewId } from './themes.ts'

const THEME_KEY = 'gimme:theme'
const VIEW_KEY = 'gimme:view'

export default function AppSettingsProvider({ children }: { children: ReactNode }) {
  // 'mono' = Minimalistic, the default (same as the backend's DEFAULT_THEME)
  const [ownTheme, setTheme] = useState<ThemeId>(() => readChoice(THEME_KEY, themeIds, 'mono'))
  const [themeOverride, setThemeOverride] = useState<ThemeId | null>(null)
  // English on a first visit; logging out keeps the last language on this device
  const [ownLanguage, setLanguage] = useState<LanguageId>(storedLanguage)
  const [languageOverride, setLanguageOverride] = useState<LanguageId | null>(null)
  const [view, setView] = useState<ViewId>(() => readChoice(VIEW_KEY, viewIds, 'photo'))
  const theme = themeOverride ?? ownTheme
  const language = languageOverride ?? ownLanguage

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language
    void switchLanguage(language)
  }, [language])

  // Only the visitor's own choices are remembered, never a shared page's theme or language
  useEffect(() => {
    store(THEME_KEY, ownTheme)
  }, [ownTheme])

  useEffect(() => {
    store(LANGUAGE_KEY, ownLanguage)
  }, [ownLanguage])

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
      language,
      ownLanguage,
      setLanguage,
      setLanguageOverride,
      view,
      setView,
    }),
    [theme, ownTheme, themeOverride, language, ownLanguage, view],
  )

  return <SettingsContext value={value}>{children}</SettingsContext>
}
