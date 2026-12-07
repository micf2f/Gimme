import { z } from 'zod'
import { CURRENCIES, ITEM_NOTE_MAX, ITEMS_PER_WISHLIST, ITEM_TITLE_MAX, PRICE_AMOUNT_MAX, URL_MAX } from '../config/limits.js'

const title = z.string()
  .trim()
  .transform(value => value.replace(/\s+/g, ' '))
  .pipe(z.string().min(1, 'Title is required').max(ITEM_TITLE_MAX, `Title must be at most ${ITEM_TITLE_MAX} characters`))

/**
 * Only http(s): these links end up as <a href> on the guest page, so `javascript:` & co. must never get in.
 * Empty string = no link (handy for form inputs).
 */
const webUrl = z.string()
  .trim()
  .max(URL_MAX, `Link must be at most ${URL_MAX} characters`)
  .transform(value => value || null)
  .pipe(z.url({ protocol: /^https?$/, error: 'Enter a valid http(s) link' }).nullable())

const note = z.string()
  .trim()
  .max(ITEM_NOTE_MAX, `Note must be at most ${ITEM_NOTE_MAX} characters`)
  .transform(value => value || null)

// Amount in minor units (cents). The frontend converts "12.99" + USD into { amount: 1299, currency: 'USD' }.
const price = z.object({
  amount: z.number()
    .int('Price must be a whole number of cents')
    .min(0, 'Price can\'t be negative')
    .max(PRICE_AMOUNT_MAX, 'Price is too large'),
  currency: z.string()
    .trim()
    .toUpperCase()
    .refine(value => CURRENCIES.has(value), 'Unknown currency'),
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
  reason: z.enum(['gifted', 'changed_mind'], 'Choose why you’re removing this wish').optional(),
})

export type CreateItemInput = z.infer<typeof createItemSchema>
export type UpdateItemInput = z.infer<typeof updateItemSchema>
export type DeleteItemInput = z.infer<typeof deleteItemSchema>

// PUT /wishlist/me/items/order: the whole list of active wish ids in the new order
export const reorderItemsSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'Invalid wish id'), 'ids must be a list of wish ids')
    .max(ITEMS_PER_WISHLIST, `A wishlist can have at most ${ITEMS_PER_WISHLIST} items`),
})

export type ReorderItemsInput = z.infer<typeof reorderItemsSchema>
