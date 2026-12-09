import { currentLocale } from '../i18n/index.ts'

export type Wish = {
  id: string
  title: string
  price: number
  currency: string
  url: string
  image: string
  /** height / width — used to reserve space in masonry views */
  aspect: number
  /** Someone already reserved it (the owner never sees who) */
  reserved: boolean
}

type Seed = [title: string, price: number, aspect: number, reserved?: boolean]

const seeds: Seed[] = [
  ['Ceramic matcha set', 48, 1.25],
  ['Wireless noise-cancelling headphones', 299, 1, true],
  ['Vintage film camera', 180, 1.5],
  ['Linen bed sheets, sage green', 129, 0.75],
  ['Hiking backpack 30L', 95, 1.33],
  ['Mechanical keyboard', 159, 0.8],
  ['Concert tickets for two', 140, 1.4, true],
  ['Scented candle trio', 36, 1.2],
  ['Polaroid photo printer', 89, 1],
  ['Cashmere scarf', 110, 1.6, true],
  ['Indoor plant: monstera', 42, 1.3],
  ['Cookbook: Salt Fat Acid Heat', 28, 1.45],
  ['Weekend spa voucher', 220, 0.7, true],
  ['Retro desk lamp', 64, 1.15],
  ['Board game night bundle', 75, 0.9],
  ['Silver hoop earrings', 58, 1.25],
]

export const mockWishes: Wish[] = seeds.map(([title, price, aspect, reserved = false], i) => {
  const id = String(i + 1)
  const height = Math.round(600 * aspect)
  return {
    id,
    title,
    price,
    currency: 'USD',
    url: `https://example.com/wish/${id}`,
    image: `https://picsum.photos/seed/gimme-${id}/600/${height}`,
    aspect,
    reserved,
  }
})

/** Same look as real items (api/items.ts formatPrice): "~48 USD" */
export function formatPrice(wish: Wish): string {
  return `~${new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 0 }).format(wish.price)} ${wish.currency}`
}
