import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../lang/en.json'
import ru from '../lang/ru.json'
import uk from '../lang/uk.json'
import { DEFAULT_LANGUAGE, isLanguage, locales, type LanguageId } from './languages.ts'

/**
 * Every text of the app lives in src/lang/<language>.json (same keys in each file). All three are small, so
 * they're bundled; the language on screen is driven by AppSettingsProvider (like the theme).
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
  resources: { en: { translation: en }, ru: { translation: ru }, uk: { translation: uk } },
  lng: storedLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  // React escapes text itself
  interpolation: { escapeValue: false },
  returnNull: false,
})

/** The language on screen (may be a shared wishlist's owner's) */
export const currentLanguage = (): LanguageId => isLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE

/** Number / date locale of the language on screen */
export const currentLocale = () => locales[currentLanguage()]

export default i18n
