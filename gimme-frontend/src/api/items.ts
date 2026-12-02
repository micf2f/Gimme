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
  /** Path on the API (`/images/…`); null → theme placeholder */
  imagePath: string | null
  /** Photo height / width; null without a photo */
  imageAspect: number | null
  price: Price | null
  note: string | null
  /** A guest reserved it (never who). Reserved items can't be edited or removed. */
  isReserved: boolean
  createdAt: string
  updatedAt: string
}

export type ItemFields = {
  title: string
  url: string | null
  price: Price | null
  note: string | null
}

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
  /** 409 when the item got reserved meanwhile */
  update: (id: string, fields: Partial<ItemFields>, photo: PhotoChange) =>
    request<Item>(`/wishlist/me/items/${id}`, { method: 'PATCH', body: itemBody(fields, photo), auth: true }),
  /** 409 when the item is reserved */
  remove: (id: string) => request<null>(`/wishlist/me/items/${id}`, { method: 'DELETE', auth: true }),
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
 * Always US-style numbers (dot for cents, comma for thousands).
 */
export function formatPrice({ amount, currency }: Price): string {
  const digits = currencyDigits(currency)
  const fractionDigits = amount % 10 ** digits !== 0 ? digits : 0
  const number = new Intl.NumberFormat('en-US', {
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
