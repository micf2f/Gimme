import { z } from 'zod'

// Messages are CODES (the frontend translates them, see errorHandler)
import { CURRENCIES, ITEM_NOTE_MAX, ITEMS_PER_WISHLIST, ITEM_TITLE_MAX, PRICE_AMOUNT_MAX, URL_MAX } from '../config/limits.js'

const title = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string().min(1, 'titleRequired').max(ITEM_TITLE_MAX, 'titleTooLong'))

/**
 * Only http(s): these links end up as <a href> on the guest page, so `javascript:` & co. must never get in.
 * Empty string = no link (handy for form inputs).
 */
const webUrl = z.string()
  .trim()
  .max(URL_MAX, 'linkTooLong')
  .transform(value => value || null)
  .pipe(z.url({ protocol: /^https?$/, error: 'linkInvalid' }).nullable())

const note = z.string()
  .trim()
  .max(ITEM_NOTE_MAX, 'noteTooLong')
  .transform(value => value || null)

// Amount in minor units (cents). The frontend converts "12.99" + USD into { amount: 1299, currency: 'USD' }.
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

/**
 * The photo comes either as an uploaded file (`image` part of the multipart request),
 * or as `imageUrl` (we download it), or `removeImage: true` (PATCH only). The file is not part of this schema:
 * the controller combines it with these fields.
 */
const imageFields = {
  imageUrl: webUrl.nullable().optional(),
}

// Optional fields accept a value, "", null or nothing at all: the frontend sends null for empty inputs
export const createItemSchema = z.object({
  title,
  url: webUrl.nullable().optional(),
  altUrl: webUrl.nullable().optional(),
  price: price.nullable().optional(),
  note: note.nullable().optional(),
  ...imageFields,
})

// PATCH: every field optional; null clears an optional field (title can't be cleared)
export const updateItemSchema = z.object({
  title: title.optional(),
  url: webUrl.nullable().optional(),
  altUrl: webUrl.nullable().optional(),
  price: price.nullable().optional(),
  note: note.nullable().optional(),
  ...imageFields,
  removeImage: z.literal(true).optional(),
})

/**
 * Why a wish is removed. Needed for a reserved wish (the guest is affected):
 * gifted = moves to the archive, the guest isn't emailed; changed_mind = deleted, the guest gets an email.
 */
export const deleteItemSchema = z.object({
  reason: z.enum(['gifted', 'changed_mind'], 'removeReasonRequired').optional(),
})

export type CreateItemInput = z.infer<typeof createItemSchema>
export type UpdateItemInput = z.infer<typeof updateItemSchema>
export type DeleteItemInput = z.infer<typeof deleteItemSchema>

// PUT /wishlist/me/items/order: the whole list of active wish ids in the new order
export const reorderItemsSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'invalidRequest'), 'invalidRequest')
    .max(ITEMS_PER_WISHLIST, 'wishLimit'),
})

export type ReorderItemsInput = z.infer<typeof reorderItemsSchema>

// POST /wishlist/me/items/link-preview: the shop link typed into the wish form
export const linkPreviewSchema = z.object({
  url: webUrl.pipe(z.string('linkInvalid')),
})

export type LinkPreviewInput = z.infer<typeof linkPreviewSchema>
