import { useMemo, useState } from 'react'
import type { Item } from '../../api/items.ts'

/** 'default' = no sort button on: the owner's own order, exactly as the API sends it */
export type SortId = 'default' | 'newest' | 'oldest' | 'price-asc' | 'price-desc'

const byNewest = (a: Item, b: Item) => b.createdAt.localeCompare(a.createdAt)

/** How many wishes are priced in each currency */
function countCurrencies(items: Item[]) {
  const counts = new Map<string, number>()
  for (const { price } of items) {
    if (price) counts.set(price.currency, (counts.get(price.currency) ?? 0) + 1)
  }
  return counts
}

/**
 * Never converts currencies: grouped by currency (the most used first), by amount inside, no price last.
 * Ties keep the owner's order (Array.sort is stable).
 */
function sortItems(items: Item[], sort: SortId): Item[] {
  if (sort === 'default') return items
  if (sort === 'newest') return [...items].sort(byNewest)
  if (sort === 'oldest') return [...items].sort((a, b) => byNewest(b, a))

  const direction = sort === 'price-asc' ? 1 : -1
  const perCurrency = countCurrencies(items)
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

/**
 * Sort + "Hide reserved" + currency filter, in memory only, so every wishlist opens with the defaults.
 * currency null = all (no-price wishes too); a code = only wishes priced in it; one gone from the list counts as all.
 */
export function useWishFilters(items: Item[]) {
  const [sort, setSort] = useState<SortId>('default')
  const [hideReserved, setHideReserved] = useState(false)
  const [pickedCurrency, setCurrency] = useState<string | null>(null)
  // The most used first, then A–Z
  const currencies = useMemo<CurrencyCount[]>(() => [...countCurrencies(items)]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)), [items])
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
