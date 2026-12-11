import { currentLocale } from '../i18n/index.ts'
import { API_URL, request } from './client.ts'

/** Mirrors gimme-backend/src/config/limits.ts */
export const ITEM_LIMITS = {
  title: 100,
  note: 500,
  url: 2048,
  /** Minor units (cents) */
  priceAmount: 100_000_000,
  imageBytes: 5 * 1024 * 1024,
} as const

export type Price = {
  /** Minor units: 12.99 USD → 1299, 500 JPY → 500 */
  amount: number
  currency: string
}

export type Item = {
  id: string
  title: string
  url: string | null
  /** "Alternative link", added while the wish was reserved (its main link was locked); shown under `url` */
  altUrl: string | null
  /** Path on the API (`/images/…`); null → theme placeholder */
  imagePath: string | null
  /** Photo height / width; null without a photo */
  imageAspect: number | null
  price: Price | null
  note: string | null
  /**
   * A guest reserved it (never who). Then the name is locked, and the link once it's set (`altUrl` takes a new
   * one); removing it asks for a reason.
   */
  isReserved: boolean
  createdAt: string
  updatedAt: string
}

export type ItemFields = {
  title: string
  url: string | null
  altUrl: string | null
  price: Price | null
  note: string | null
}

/** What a shop page tells about the wish (`POST /wishlist/me/items/link-preview`); each part may be missing */
export type LinkPreview = {
  imageUrl: string | null
  title: string | null
  price: Price | null
}

export type RemoveReason = 'gifted' | 'changed_mind'

/** Photo change sent with create/edit. `keep` = leave it as it is (edit only). */
export type PhotoChange =
  | { kind: 'keep' }
  | { kind: 'file', file: Blob }
  | { kind: 'url', url: string }
  | { kind: 'remove' }

/** JSON when possible; multipart (`data` JSON part + `image` file) only when a file goes along */
function itemBody(fields: Partial<ItemFields>, photo: PhotoChange) {
  if (photo.kind === 'file') {
    const form = new FormData()
    form.append('data', JSON.stringify(fields))
    form.append('image', photo.file, photo.file instanceof File ? photo.file.name : 'pasted-image.png')
    return form
  }
  if (photo.kind === 'url') return { ...fields, imageUrl: photo.url }
  if (photo.kind === 'remove') return { ...fields, removeImage: true }
  return fields
}

export const itemsApi = {
  list: () => request<{ items: Item[], limit: number }>('/wishlist/me/items', { auth: true }),
  create: (fields: ItemFields, photo: PhotoChange) =>
    request<Item>('/wishlist/me/items', { method: 'POST', body: itemBody(fields, photo), auth: true }),
  /** 409 for a change of a reserved wish's name / locked link, or when it got reserved meanwhile */
  update: (id: string, fields: Partial<ItemFields>, photo: PhotoChange) =>
    request<Item>(`/wishlist/me/items/${id}`, { method: 'PATCH', body: itemBody(fields, photo), auth: true }),
  /**
   * A reserved wish needs a reason (409 without one): `gifted` moves it to the archive (no email),
   * `changed_mind` deletes it and emails the guest. A free wish needs none.
   */
  /** Drag-and-drop: every wish id in the new order; answers with the list in that order (409 = list changed meanwhile) */
  reorder: (ids: string[]) =>
    request<{ items: Item[], limit: number }>('/wishlist/me/items/order', { method: 'PUT', body: { ids }, auth: true }),
  /** Reads the photo, name and price from a shop page. Never fails because of the page: all null instead. */
  linkPreview: (url: string) =>
    request<LinkPreview>('/wishlist/me/items/link-preview', { method: 'POST', body: { url }, auth: true }),
  remove: (id: string, reason?: RemoveReason) =>
    request<null>(`/wishlist/me/items/${id}`, { method: 'DELETE', body: reason ? { reason } : undefined, auth: true }),
}

/** Full photo URL (mock/demo data may already use absolute URLs) */
export function itemImageSrc(item: Pick<Item, 'imagePath'>): string | null {
  if (!item.imagePath) return null
  return /^https?:\/\//.test(item.imagePath) ? item.imagePath : `${API_URL}${item.imagePath}`
}

/**
 * Space to reserve for a photo in the photo/card views: its own proportions, but very tall
 * screenshots or very wide banners are cropped a little so one item can't take over the column.
 */
export function displayAspect(item: Pick<Item, 'imagePath' | 'imageAspect'>): number {
  if (!item.imagePath || !item.imageAspect) return 1
  return Math.min(Math.max(item.imageAspect, 0.5), 1.8)
}

// ---------- Money ----------

/** How many minor digits a currency has: USD 2, JPY 0, KWD 3 */
export function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

/**
 * Shop prices change (sales…), so every price is shown as approximate, number then currency code:
 * "~1,800 UAH", "~48.99 USD". No currency signs. Cents appear only when there are any.
 * Numbers follow the language on screen: "~1,800.50 UAH" in English, "~1 800,50 UAH" in Russian / Ukrainian
 * (same as the emails, backend utils/price.ts).
 */
export function formatPrice({ amount, currency }: Price): string {
  const digits = currencyDigits(currency)
  const fractionDigits = amount % 10 ** digits !== 0 ? digits : 0
  const number = new Intl.NumberFormat(currentLocale(), {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount / 10 ** digits)
  return `~${number} ${currency}`
}

/** "12.99" + USD → 1299, without float rounding surprises (string math) */
export function toMinorUnits(text: string, currency: string): number {
  const digits = currencyDigits(currency)
  const [whole, fraction = ''] = text.split('.')
  return Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0').slice(0, digits) || 0)
}

/** 1299 + USD → "12.99"; 4800 → "48" (for the edit form) */
export function fromMinorUnits({ amount, currency }: Price): string {
  const digits = currencyDigits(currency)
  const whole = Math.floor(amount / 10 ** digits)
  const fraction = amount % 10 ** digits
  return fraction ? `${whole}.${String(fraction).padStart(digits, '0').replace(/0+$/, '')}` : String(whole)
}

/** "https://www.shop.com/x" → "shop.com" */
export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
