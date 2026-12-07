import { z } from 'zod'
import { currencyDigits, ITEM_LIMITS, toMinorUnits, type ItemFields } from '../api/items.ts'

/**
 * Item form, mirroring gimme-backend/src/validation/itemSchemas.ts (the backend stays the source of truth).
 * Every input is a string here; `toItemFields` turns valid values into what the API wants.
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
    .min(1, 'Give your wish a name')
    .max(ITEM_LIMITS.title, `Name must be at most ${ITEM_LIMITS.title} characters`))

const url = z.string()
  .trim()
  .max(ITEM_LIMITS.url, `Link must be at most ${ITEM_LIMITS.url} characters`)
  .refine(value => value === '' || isWebUrl(value), 'Enter a full link starting with https://')

// Comma is already turned into a dot while typing (see ItemForm)
const priceAmount = z.string()
  .trim()
  .refine(value => value === '' || /^\d+(\.\d+)?$/.test(value), 'Enter a number, e.g. 25 or 12.99')

const note = z.string()
  .trim()
  .max(ITEM_LIMITS.note, `Note must be at most ${ITEM_LIMITS.note} characters`)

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
        message: digits === 0 ? `${currency} has no cents: enter a whole number` : `Use at most ${digits} digits after the dot`,
      })
    } else if (toMinorUnits(value, currency) > ITEM_LIMITS.priceAmount) {
      ctx.addIssue({ code: 'custom', path: ['priceAmount'], message: 'That price is too large' })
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

const displayNames = new Intl.DisplayNames(['en'], { type: 'currency' })
const option = (code: string) => ({ code, label: `${code} · ${displayNames.of(code) ?? code}` })

export const currencyOptions = {
  popular: POPULAR.map(option),
  all: Intl.supportedValuesOf('currency').filter(code => !POPULAR.includes(code)).map(option),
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
