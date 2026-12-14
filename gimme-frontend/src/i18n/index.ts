import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../lang/en.json'
import { readChoice } from '../utils/storage.ts'
import { DEFAULT_LANGUAGE, isLanguage, languageIds, locales, type LanguageId } from './languages.ts'

// Texts live in src/lang/<language>.json. English is built in (also the fallback); the others download on first use.

export const LANGUAGE_KEY = 'gimme:lang'

/** This device's language: the last one picked or saved on the account; English on a first visit */
export const storedLanguage = () => readChoice(LANGUAGE_KEY, languageIds, DEFAULT_LANGUAGE)

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: DEFAULT_LANGUAGE,
  partialBundledLanguages: true,
  fallbackLng: DEFAULT_LANGUAGE,
  // React escapes text itself
  interpolation: { escapeValue: false },
  returnNull: false,
})

const languageFiles = import.meta.glob<{ default: Record<string, unknown> }>(['../lang/*.json', '!../lang/en.json'])

/** Makes sure a language's texts are here (downloads them once). Never throws: English stays as the fallback. */
async function loadLanguage(language: LanguageId): Promise<void> {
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
const currentLanguage = (): LanguageId => isLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE

/** Number / date locale of the language on screen */
export const currentLocale = () => locales[currentLanguage()]

export default i18n
