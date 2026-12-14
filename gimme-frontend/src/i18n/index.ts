import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../lang/en.json'
import { DEFAULT_LANGUAGE, isLanguage, locales, type LanguageId } from './languages.ts'

/**
 * Every text of the app lives in src/lang/<language>.json (same keys in each file). English is built in (it's
 * also the fallback); the others are separate files, downloaded the first time they're needed
 * (`loadLanguage`). The language on screen is driven by AppSettingsProvider (like the theme).
 */

export const LANGUAGE_KEY = 'gimme:lang'

/** This device's language: the last one picked or saved on the account; English on a first visit */
export function storedLanguage(): LanguageId {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY)
    return isLanguage(value) ? value : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  // main.tsx loads the device's language before the first render, then AppSettingsProvider switches to it
  lng: DEFAULT_LANGUAGE,
  partialBundledLanguages: true,
  fallbackLng: DEFAULT_LANGUAGE,
  // React escapes text itself
  interpolation: { escapeValue: false },
  returnNull: false,
})

// One file per language, each its own small download (Vite makes a chunk per file)
const languageFiles = import.meta.glob<{ default: Record<string, unknown> }>(['../lang/*.json', '!../lang/en.json'])

/** Makes sure a language's texts are here (downloads them once). Never throws: English stays as the fallback. */
export async function loadLanguage(language: LanguageId): Promise<void> {
  if (i18n.hasResourceBundle(language, 'translation')) return
  try {
    const file = await languageFiles[`../lang/${language}.json`]()
    i18n.addResourceBundle(language, 'translation', file.default)
  } catch (error) {
    console.error(`Could not load the ${language} texts:`, error)
  }
}

let latestSwitch = 0

/** Shows a language once its texts are loaded; when switched quickly, only the newest pick wins */
export async function switchLanguage(language: LanguageId): Promise<void> {
  const switchId = ++latestSwitch
  await loadLanguage(language)
  if (switchId === latestSwitch) await i18n.changeLanguage(language)
}

/** The language on screen (may be a shared wishlist's owner's) */
export const currentLanguage = (): LanguageId => isLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE

/** Number / date locale of the language on screen */
export const currentLocale = () => locales[currentLanguage()]

export default i18n
