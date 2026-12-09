import { z } from 'zod'
import { currencyDigits, ITEM_LIMITS, toMinorUnits, type ItemFields } from '../api/items.ts'
import { messageKey } from '../i18n/messages.ts'

/**
 * Item form, mirroring gimme-backend/src/validation/itemSchemas.ts (the backend stays the source of truth).
 * Every input is a string here; `toItemFields` turns valid values into what the API wants.
 * Messages are translation keys (src/lang), translated when shown (see i18n/messages.ts).
 */

function isWebUrl(value: string) {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

const title = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string()
    .min(1, 'errors.titleRequired')
    .max(ITEM_LIMITS.title, messageKey('errors.titleTooLongMax', { max: ITEM_LIMITS.title })))

const url = z.string()
  .trim()
  .max(ITEM_LIMITS.url, messageKey('errors.linkTooLongMax', { max: ITEM_LIMITS.url }))
  .refine(value => value === '' || isWebUrl(value), 'errors.linkInvalid')

// Comma is already turned into a dot while typing (see ItemForm)
const priceAmount = z.string()
  .trim()
  .refine(value => value === '' || /^\d+(\.\d+)?$/.test(value), 'errors.priceInvalid')

const note = z.string()
  .trim()
  .max(ITEM_LIMITS.note, messageKey('errors.noteTooLongMax', { max: ITEM_LIMITS.note }))

export const itemFormSchema = z.object({
  title,
  url,
  altUrl: url,
  priceAmount,
  currency: z.string().length(3),
  note,
})
  // Checks that need the currency too (runs even when other fields have errors, so all errors show at once)
  .superRefine(({ priceAmount, currency }, ctx) => {
    const value = priceAmount.trim()
    if (!/^\d+(\.\d+)?$/.test(value)) return

    const digits = currencyDigits(currency)
    const decimals = value.split('.')[1]?.length ?? 0
    if (decimals > digits) {
      ctx.addIssue({
        code: 'custom',
        path: ['priceAmount'],
        message: digits === 0
          ? messageKey('errors.priceNoCents', { currency })
          : messageKey('errors.priceDecimals', { digits }),
      })
    } else if (toMinorUnits(value, currency) > ITEM_LIMITS.priceAmount) {
      ctx.addIssue({ code: 'custom', path: ['priceAmount'], message: 'errors.priceTooLarge' })
    }
  })

export type ItemFormInput = z.input<typeof itemFormSchema>
export type ItemFormValues = z.output<typeof itemFormSchema>

export const itemFormFields = ['title', 'url', 'altUrl', 'priceAmount', 'currency', 'note'] as const

export function toItemFields(values: ItemFormValues): ItemFields {
  return {
    title: values.title,
    url: values.url || null,
    altUrl: values.altUrl || null,
    price: values.priceAmount ? { amount: toMinorUnits(values.priceAmount, values.currency), currency: values.currency } : null,
    note: values.note || null,
  }
}

// ---------- Currencies ----------

const LAST_CURRENCY_KEY = 'gimme:currency'

/** Shown first in the dropdown */
const POPULAR = ['USD', 'EUR', 'GBP', 'UAH', 'PLN', 'CZK', 'CHF', 'CAD', 'AUD', 'JPY']

/** "UAH · Ukrainian Hryvnia", with the currency names in the given locale (the language on screen) */
export function currencyOptions(locale: string) {
  const displayNames = new Intl.DisplayNames([locale], { type: 'currency' })
  const option = (code: string) => ({ code, label: `${code} · ${displayNames.of(code) ?? code}` })
  return {
    popular: POPULAR.map(option),
    all: Intl.supportedValuesOf('currency').filter(code => !POPULAR.includes(code)).map(option),
  }
}

/** The currency used last time, so people with one currency never have to pick it again */
export function lastCurrency(): string {
  try {
    return localStorage.getItem(LAST_CURRENCY_KEY) ?? 'USD'
  } catch {
    return 'USD'
  }
}

export function rememberCurrency(code: string) {
  try {
    localStorage.setItem(LAST_CURRENCY_KEY, code)
  } catch {
    // storage unavailable: just default to USD next time
  }
}
