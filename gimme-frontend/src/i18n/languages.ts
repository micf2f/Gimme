/** Language ids, same list as the backend's `src/config/languages.ts`. Keep both in sync. */
export const languageIds = ['en', 'ru', 'uk'] as const
export type LanguageId = typeof languageIds[number]

/** First visit and accounts from before languages existed */
export const DEFAULT_LANGUAGE: LanguageId = 'en'

/** Number and date formats per language (prices, "Added Dec 9, 2026") */
export const locales: Record<LanguageId, string> = { en: 'en-US', ru: 'ru-RU', uk: 'uk-UA' }

/** Short button labels. Ukrainian shows "UA": "UK" (its ISO code) reads as the United Kingdom */
export const shortLabels: Record<LanguageId, string> = { en: 'EN', ru: 'RU', uk: 'UA' }

export const isLanguage = (value: unknown): value is LanguageId => languageIds.includes(value as LanguageId)
