/** Product limits in one place, so the frontend docs and the checks never drift apart. */

export const ITEMS_PER_WISHLIST = 30

export const ITEM_TITLE_MAX = 100
export const ITEM_NOTE_MAX = 500
export const URL_MAX = 2048

/** Price in minor units (cents): 100 000 000 = 1 000 000.00 */
export const PRICE_AMOUNT_MAX = 100_000_000
/** Every ISO 4217 code Node knows (USD, EUR, UAH, JPY, ...) */
export const CURRENCIES = new Set(Intl.supportedValuesOf('currency'))

/** Upload / download size cap for the original image, before we shrink it */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024
/** Stored images fit into this square (longest side), keeping proportions */
export const IMAGE_MAX_SIDE = 1200
export const IMAGE_FETCH_TIMEOUT_MS = 10_000
export const IMAGE_FETCH_MAX_REDIRECTS = 3

/** A guest (by email) can hold at most this many reservations in one wishlist */
export const RESERVATIONS_PER_EMAIL = 3
/** How long the "confirm your reservation" link works */
export const RESERVATION_CONFIRM_TTL_MS = 24 * 60 * 60 * 1000
