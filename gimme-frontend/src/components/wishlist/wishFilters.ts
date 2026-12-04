import { useMemo, useState } from 'react'
import type { Item } from '../../api/items.ts'

/** 'default' = no sort button active: the list's own order (newest first) */
export type SortId = 'default' | 'newest' | 'oldest' | 'price-asc' | 'price-desc'

const byNewest = (a: Item, b: Item) => b.createdAt.localeCompare(a.createdAt)

/**
 * Price sorting never converts currencies: wishes are grouped by currency (the most used one first),
 * sorted by amount inside each group, and wishes without a price go last.
 */
export function sortItems(items: Item[], sort: SortId): Item[] {
  if (sort === 'default' || sort === 'newest') return [...items].sort(byNewest)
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
      return byNewest(a, b)
    }
    if (a.price.currency !== b.price.currency) {
      return (perCurrency.get(b.price.currency)! - perCurrency.get(a.price.currency)!)
        || a.price.currency.localeCompare(b.price.currency)
    }
    return (a.price.amount - b.price.amount) * direction || byNewest(a, b)
  })
}

/** Sort + "Hide reserved" state for a list; only in memory, so every wishlist opens with the defaults */
export function useWishFilters(items: Item[]) {
  const [sort, setSort] = useState<SortId>('default')
  const [hideReserved, setHideReserved] = useState(false)
  const visible = useMemo(
    () => sortItems(hideReserved ? items.filter(item => !item.isReserved) : items, sort),
    [items, sort, hideReserved],
  )
  return { visible, sort, setSort, hideReserved, setHideReserved }
}
