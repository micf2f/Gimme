/** Language ids, same list as the frontend's `src/i18n/languages.ts`. Keep both in sync. */
export const LANGUAGES = ['en', 'ru', 'uk'] as const
export type LanguageId = typeof LANGUAGES[number]

/** New accounts without a choice and accounts from before languages existed (no field in the DB) */
export const DEFAULT_LANGUAGE: LanguageId = 'en'

export const languageOf = (value: string | null | undefined): LanguageId =>
  LANGUAGES.includes(value as LanguageId) ? value as LanguageId : DEFAULT_LANGUAGE
