import type { LanguageId } from '../config/languages.js'

/** Number styles per language: "1,800.50" in English, "1 800,50" in Russian / Ukrainian */
const NUMBER_LOCALES: Record<LanguageId, string> = { en: 'en-US', ru: 'ru-RU', uk: 'uk-UA' }

/**
 * Same format as the frontend (src/api/items.ts formatPrice): "~1,800 UAH", "~48.99 USD" (number + code, no
 * currency signs), cents only if any. Numbers follow the email's language.
 */
export function formatPrice({ amount, currency }: { amount: number, currency: string }, language: LanguageId): string {
  let digits = 2
  try {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    // unknown code: assume cents
  }
  const fractionDigits = amount % 10 ** digits !== 0 ? digits : 0
  const number = new Intl.NumberFormat(NUMBER_LOCALES[language], {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount / 10 ** digits)
  return `~${number} ${currency}`
}
