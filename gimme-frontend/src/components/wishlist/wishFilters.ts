import { useMemo, useState } from 'react'
import type { Item } from '../../api/items.ts'

/** 'default' = no sort button active: the owner's own order (drag-and-drop), exactly as the API sends it */
export type SortId = 'default' | 'newest' | 'oldest' | 'price-asc' | 'price-desc'

const byNewest = (a: Item, b: Item) => b.createdAt.localeCompare(a.createdAt)

/**
 * Price sorting never converts currencies: wishes are grouped by currency (the most used one first),
 * sorted by amount inside each group, and wishes without a price go last. Ties keep the owner's order
 * (Array.sort is stable).
 */
export function sortItems(items: Item[], sort: SortId): Item[] {
  if (sort === 'default') return items
  if (sort === 'newest') return [...items].sort(byNewest)
  if (sort === 'oldest') return [...items].sort((a, b) => byNewest(b, a))

  const direction = sort === 'price-asc' ? 1 : -1
  const perCurrency = new Map<string, number>()
  for (const { price } of items) {
    if (price) perCurrency.set(price.currency, (perCurrency.get(price.currency) ?? 0) + 1)
  }
  return [...items].sort((a, b) => {
    if (!a.price || !b.price) {
      if (a.price) return -1
      if (b.price) return 1
      return 0
    }
    if (a.price.currency !== b.price.currency) {
      return (perCurrency.get(b.price.currency)! - perCurrency.get(a.price.currency)!)
        || a.price.currency.localeCompare(b.price.currency)
    }
    return (a.price.amount - b.price.amount) * direction
  })
}

export type CurrencyCount = { code: string, count: number }

/** Currencies used in the list's prices, the most used first (then A–Z) */
export function listCurrencies(items: Item[]): CurrencyCount[] {
  const counts = new Map<string, number>()
  for (const { price } of items) {
    if (price) counts.set(price.currency, (counts.get(price.currency) ?? 0) + 1)
  }
  return [...counts]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
}

/**
 * Sort + "Hide reserved" + currency filter for a list; only in memory, so every wishlist opens with the
 * defaults (owner's order, everything shown, all currencies). currency = null: all currencies (wishes without
 * a price too); a code: only wishes priced in it. A currency that's gone from the list (after a reload) counts as all.
 */
export function useWishFilters(items: Item[]) {
  const [sort, setSort] = useState<SortId>('default')
  const [hideReserved, setHideReserved] = useState(false)
  const [pickedCurrency, setCurrency] = useState<string | null>(null)
  const currencies = useMemo(() => listCurrencies(items), [items])
  const currency = currencies.some(({ code }) => code === pickedCurrency) ? pickedCurrency : null
  const visible = useMemo(
    () => sortItems(
      items.filter(item => (!hideReserved || !item.isReserved) && (!currency || item.price?.currency === currency)),
      sort,
    ),
    [items, sort, hideReserved, currency],
  )
  return { visible, sort, setSort, hideReserved, setHideReserved, currencies, currency, setCurrency }
}
