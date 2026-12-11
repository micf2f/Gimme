import { CURRENCIES, ITEM_TITLE_MAX, PRICE_AMOUNT_MAX, URL_MAX } from '../config/limits.js'

/**
 * Reads what a shop page tells link previews (Telegram, Viber...): photo, product name, price.
 * A few regexes instead of a full HTML parser: we only need <meta>, <link>, <title> and JSON-LD blocks.
 */

export type PagePrice = { amount: number, currency: string }

export type PageMeta = {
  imageUrl: string | null
  title: string | null
  price: PagePrice | null
}

// ---------- Text helpers ----------

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '\'',
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  laquo: '«',
  raquo: '»',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  times: '×',
  reg: '®',
  trade: '™',
  copy: '©',
}

const decodeEntities = (text: string) => text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
  if (entity[0] === '#') {
    const code = entity[1] === 'x' || entity[1] === 'X' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10)
    return Number.isFinite(code) && code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : match
  }
  return NAMED_ENTITIES[entity.toLowerCase()] ?? match
})

const cleanText = (text: string) => decodeEntities(text).replace(/\s+/g, ' ').trim()

/** Attributes of one tag: <meta property="og:image" content="..."> → { property: 'og:image', content: '...' } */
const attributesOf = (tag: string) => {
  const attributes: Record<string, string> = {}
  for (const match of tag.matchAll(/([^\s=/<>"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    const name = match[1].toLowerCase()
    if (!(name in attributes)) {
      attributes[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '')
    }
  }
  return attributes
}

// ---------- Charset ----------

/** Pages are usually UTF-8, but some old shops still send windows-1251 */
export const decodeHtml = (body: Buffer, contentType: string): string => {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1]
  const head = body.subarray(0, 4096).toString('latin1')
  const fromMeta = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1]
  const charset = (fromHeader ?? fromMeta ?? 'utf-8').toLowerCase()
  try {
    return new TextDecoder(charset).decode(body)
  } catch {
    return new TextDecoder('utf-8').decode(body)
  }
}

// ---------- JSON-LD (schema.org Product) ----------

type Json = unknown
type JsonObject = Record<string, Json>

const isObject = (value: Json): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value)

const hasType = (node: JsonObject, ...types: string[]) => {
  const type = node['@type']
  const list = Array.isArray(type) ? type : [type]
  return list.some(entry => typeof entry === 'string' && types.includes(entry.replace(/^https?:\/\/schema\.org\//, '')))
}

/** Every object in the JSON-LD blocks (arrays, @graph and nesting included) */
const allNodes = (value: Json, found: JsonObject[] = [], depth = 0): JsonObject[] => {
  if (depth > 8) return found
  if (Array.isArray(value)) {
    for (const entry of value) allNodes(entry, found, depth + 1)
  } else if (isObject(value)) {
    found.push(value)
    for (const entry of Object.values(value)) {
      if (typeof entry === 'object') allNodes(entry, found, depth + 1)
    }
  }
  return found
}

/** Every schema.org product on the page, in page order (a ProductGroup comes before its variants) */
const findProducts = (html: string): JsonObject[] => {
  const products: JsonObject[] = []
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: Json
    try {
      data = JSON.parse(match[1].trim())
    } catch {
      continue
    }
    products.push(...allNodes(data).filter(node => hasType(node, 'Product', 'ProductGroup', 'IndividualProduct')))
  }
  return products
}

/**
 * The product version the link points to. Shops with versions (colour, size, case type...) list each one with
 * its own link, e.g. Shopify's "…/fawn-case?variant=534053": when the pasted link carries the same parameters,
 * that version's price and photo are the right ones, not the page's default (og:price is the default version).
 */
const findLinkedVariant = (products: JsonObject[], pageUrl: URL): JsonObject | null => {
  if (!pageUrl.search) return null
  const samePath = (url: URL) => url.host === pageUrl.host && url.pathname.replace(/\/$/, '') === pageUrl.pathname.replace(/\/$/, '')
  const pointsHere = (raw: Json) => {
    if (typeof raw !== 'string') return false
    try {
      const url = new URL(raw, pageUrl)
      const params = [...url.searchParams]
      return samePath(url) && params.length > 0 && params.every(([key, value]) => pageUrl.searchParams.get(key) === value)
    } catch {
      return false
    }
  }
  return products.find(product => [product.url, product['@id'], ...allNodes(product.offers).map(offer => offer.url)].some(pointsHere)) ?? null
}

const firstString = (value: Json): string | null => {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) {
    for (const entry of value) {
      const text = firstString(entry)
      if (text) return text
    }
    return null
  }
  if (isObject(value)) {
    return firstString(value.url ?? value.contentUrl ?? value['@id'])
  }
  return null
}

const productOffer = (product: JsonObject): { price: Json, currency: Json } | null => {
  for (const offer of allNodes(product.offers)) {
    const spec = isObject(offer.priceSpecification) ? offer.priceSpecification : Array.isArray(offer.priceSpecification) && isObject(offer.priceSpecification[0]) ? offer.priceSpecification[0] : null
    const price = offer.price ?? offer.lowPrice ?? spec?.price
    const currency = offer.priceCurrency ?? spec?.priceCurrency
    if (price !== undefined && currency !== undefined) return { price, currency }
  }
  return null
}

// ---------- Field clean-up ----------

/** "1 299,00" / "1,299.00" / "1299" → 1299 (as a number of major units) */
const parseAmount = (raw: Json): number | null => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw !== 'string') return null
  let text = raw.replace(/[\s']/g, '').replace(/[^\d.,]/g, '')
  if (!/\d/.test(text)) return null
  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma !== -1 && lastDot !== -1) {
    // Both: the last one is the decimal point
    text = lastComma > lastDot ? text.replace(/\./g, '').replace(',', '.') : text.replace(/,/g, '')
  } else if (lastComma !== -1) {
    // Only commas: "12,99" = decimal, "1,299" / "1,299,000" = thousands
    text = /,\d{1,2}$/.test(text) && text.split(',').length === 2 ? text.replace(',', '.') : text.replace(/,/g, '')
  } else if ((text.match(/\./g) ?? []).length > 1) {
    // "1.299.000" = thousands
    text = text.replace(/\./g, '')
  }
  const amount = Number(text)
  return Number.isFinite(amount) ? amount : null
}

const currencyDigits = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2

/** Only a price the wish form would accept: known currency, more than 0, under the limit */
const toPrice = (rawAmount: Json, rawCurrency: Json): PagePrice | null => {
  if (typeof rawCurrency !== 'string') return null
  const currency = rawCurrency.trim().toUpperCase()
  if (!CURRENCIES.has(currency)) return null
  const major = parseAmount(rawAmount)
  if (major === null || major <= 0) return null
  const amount = Math.round(major * 10 ** currencyDigits(currency))
  return amount > 0 && amount <= PRICE_AMOUNT_MAX ? { amount, currency } : null
}

/** Shops' generic share pictures (logo, icon) aren't the wish's photo */
const looksLikeLogo = (url: string) => /logo|share-?icons?|favicon|apple-touch-icon|placeholder|no[-_]?image|default[-_]?(?:og|share|image)/i.test(new URL(url).pathname)

/** Absolute http(s) link, or null (data: pictures, javascript:, broken URLs) */
const toWebUrl = (raw: string | null | undefined, base: URL): string | null => {
  if (!raw) return null
  try {
    const url = new URL(raw.trim(), base)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    const text = url.toString()
    return text.length <= URL_MAX ? text : null
  } catch {
    return null
  }
}

/** Squeezes a name into the title limit, cutting at a space when there is one near the end */
const fitTitle = (title: string) => {
  if (title.length <= ITEM_TITLE_MAX) return title
  const cut = title.slice(0, ITEM_TITLE_MAX - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > ITEM_TITLE_MAX * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, '')}…`
}

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** "rozetka" from www.rozetka.com.ua, "amazon" from amazon.co.uk */
const domainWordOf = (pageUrl: URL) => {
  const parts = pageUrl.hostname.replace(/^www\./, '').split('.')
  const secondLevel = new Set(['com', 'co', 'org', 'net', 'gov', 'edu', 'in', 'kiev', 'kyiv'])
  const word = parts.length >= 3 && secondLevel.has(parts[parts.length - 2]) ? parts[parts.length - 3] : parts[parts.length - 2]
  return word ?? ''
}

const mentionsShop = (part: string, siteName: string | null, pageUrl: URL) => {
  const lower = part.toLowerCase()
  const domainWord = domainWordOf(pageUrl)
  return Boolean((siteName && lower.includes(siteName.toLowerCase())) || (domainWord.length >= 3 && lower.includes(domainWord)))
}

const isOnlyShopName = (title: string, siteName: string | null, pageUrl: URL) => {
  const text = letters(title)
  return text === letters(domainWordOf(pageUrl)) || (siteName !== null && text === letters(siteName))
}

/**
 * Page titles often carry the shop's name: "Lego Technic 42115 | Rozetka", "Kettle – Buy at Epicentr".
 * "|" almost always separates the shop part, so everything after the first one goes. Other separators
 * (– — - : ·) only when the part after them names the shop (og:site_name or the domain), so
 * "iPhone 15 - 128GB" stays whole.
 */
const cleanTitle = (raw: string | null | undefined, siteName: string | null, pageUrl: URL): string | null => {
  if (!raw) return null
  let title = cleanText(raw)

  const pipe = title.split(/\s+\|\s+/)
  if (pipe.length > 1 && pipe[0].length >= 3) title = pipe[0]

  const namesShop = (part: string) => mentionsShop(part, siteName, pageUrl)
  // "Amazon.com: Kettle", "ROZETKA – Kettle": a short shop part in front
  const prefix = /^(.{2,40}?)\s*[:–—\-·]\s+/.exec(title)
  if (prefix && namesShop(prefix[1])) title = title.slice(prefix[0].length)
  // "Kettle – buy at Epicentr", "Kettle - Example Store": a short shop part at the end
  const suffix = /\s+[:–—\-·]\s+((?:(?!\s[:–—\-·]\s).){2,60})$/.exec(title)
  if (suffix && namesShop(suffix[1])) title = title.slice(0, suffix.index)

  title = title.trim()
  // A title that is only the shop's name ("Amazon") is a home, error or bot-check page, not a product
  if (!title || isOnlyShopName(title, siteName, pageUrl)) return null
  return fitTitle(title)
}

// ---------- Reading a page ----------

export const readPageMeta = (html: string, pageUrl: URL): PageMeta => {
  // <meta property|name|itemprop="..." content="...">: first value wins
  const meta = new Map<string, string>()
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = attributesOf(match[0])
    const key = (attributes.property ?? attributes.name ?? attributes.itemprop)?.toLowerCase().trim()
    const content = attributes.content
    if (key && content?.trim() && !meta.has(key)) meta.set(key, content.trim())
  }
  let imageSrcLink: string | null = null
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const attributes = attributesOf(match[0])
    if (attributes.rel?.toLowerCase().split(/\s+/).includes('image_src') && attributes.href) {
      imageSrcLink = attributes.href
      break
    }
  }
  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? null
  const products = findProducts(html)
  const product = products[0] ?? null
  const variant = findLinkedVariant(products, pageUrl)
  const siteName = meta.get('og:site_name') ? cleanText(meta.get('og:site_name')!) : null

  const imageUrl = [
    variant ? firstString(variant.image) : null,
    meta.get('og:image:secure_url'),
    meta.get('og:image'),
    meta.get('og:image:url'),
    meta.get('twitter:image'),
    meta.get('twitter:image:src'),
    product ? firstString(product.image) : null,
    imageSrcLink,
  ].map(candidate => toWebUrl(candidate, pageUrl)).find(url => url && !looksLikeLogo(url)) ?? null

  // The linked version's name, then the product's own (cleanest: no shop name glued on) (no shop name glued on), then the preview title, then <title>
  const title = [
    variant && typeof variant.name === 'string' ? variant.name : null,
    product && typeof product.name === 'string' ? product.name : null,
    meta.get('og:title'),
    meta.get('twitter:title'),
    titleTag,
  ].map(candidate => cleanTitle(candidate, siteName, pageUrl)).find(Boolean) ?? null

  const variantOffer = variant ? productOffer(variant) : null
  const offer = product ? productOffer(product) : null
  const price = (variantOffer ? toPrice(variantOffer.price, variantOffer.currency) : null)
    ?? toPrice(meta.get('product:price:amount'), meta.get('product:price:currency'))
    ?? toPrice(meta.get('og:price:amount'), meta.get('og:price:currency'))
    ?? (offer ? toPrice(offer.price, offer.currency) : null)
    ?? toPrice(meta.get('price'), meta.get('pricecurrency'))

  // No product name, no price and nothing marked as a product: a home, error or bot-check page.
  // Its picture is the shop's logo, not the wish.
  if (!title && !price && !product) {
    return { imageUrl: null, title: null, price: null }
  }
  return { imageUrl, title, price }
}
