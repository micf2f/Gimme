import { z } from 'zod'
import { CURRENCIES, ITEM_NOTE_MAX, ITEMS_PER_WISHLIST, ITEM_TITLE_MAX, PRICE_AMOUNT_MAX, URL_MAX } from '../config/limits.js'

// Messages are CODES: the frontend translates them

const title = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string().min(1, 'titleRequired').max(ITEM_TITLE_MAX, 'titleTooLong'))

// Only http(s): links end up as <a href> on the guest page, so `javascript:` & co. must never get in. "" = no link.
const webUrl = z.string()
  .trim()
  .max(URL_MAX, 'linkTooLong')
  .transform(value => value || null)
  .pipe(z.url({ protocol: /^https?$/, error: 'linkInvalid' }).nullable())

const note = z.string()
  .trim()
  .max(ITEM_NOTE_MAX, 'noteTooLong')
  .transform(value => value || null)

// Amount in minor units (cents)
const price = z.object({
  amount: z.number()
    .int('priceInvalid')
    .min(0, 'priceNegative')
    .max(PRICE_AMOUNT_MAX, 'priceTooLarge'),
  currency: z.string()
    .trim()
    .toUpperCase()
    .refine(value => CURRENCIES.has(value), 'unknownCurrency'),
})

// The photo is a multipart file (not in the schema), `imageUrl` (downloaded by the server) or `removeImage`
export const createItemSchema = z.object({
  title,
  url: webUrl.nullable().optional(),
  altUrl: webUrl.nullable().optional(),
  price: price.nullable().optional(),
  note: note.nullable().optional(),
  imageUrl: webUrl.nullable().optional(),
})

export const updateItemSchema = createItemSchema.partial().extend({
  removeImage: z.literal(true).optional(),
})

// Required for a reserved wish: gifted = archived, changed_mind = deleted and the guest is emailed
export const deleteItemSchema = z.object({
  reason: z.enum(['gifted', 'changed_mind'], 'removeReasonRequired').optional(),
})

export const reorderItemsSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'invalidRequest'), 'invalidRequest')
    .max(ITEMS_PER_WISHLIST, 'wishLimit'),
})

export const linkPreviewSchema = z.object({
  url: webUrl.pipe(z.string('linkInvalid')),
  // The device's time zone ("Europe/Kyiv"): the person's country when the request doesn't tell it
  timeZone: z.string().max(64).optional(),
})

export type CreateItemInput = z.infer<typeof createItemSchema>
export type UpdateItemInput = z.infer<typeof updateItemSchema>
export type DeleteItemInput = z.infer<typeof deleteItemSchema>
export type ReorderItemsInput = z.infer<typeof reorderItemsSchema>
