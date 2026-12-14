import type { LanguageId } from '../config/languages.js'

/** Number styles per language: "1,800.50" in English, "1 800,50" in Russian / Ukrainian */
const NUMBER_LOCALES: Record<LanguageId, string> = { en: 'en-US', ru: 'ru-RU', uk: 'uk-UA' }

/** Digits after the point: 2 for USD, 0 for JPY */
export const currencyDigits = (currency: string) => {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

/** Same format as the frontend's formatPrice: "~1,800 UAH", "~48.99 USD", cents only if any */
export function formatPrice({ amount, currency }: { amount: number, currency: string }, language: LanguageId): string {
  const digits = currencyDigits(currency)
  const fractionDigits = amount % 10 ** digits !== 0 ? digits : 0
  const number = new Intl.NumberFormat(NUMBER_LOCALES[language], {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount / 10 ** digits)
  return `~${number} ${currency}`
}
