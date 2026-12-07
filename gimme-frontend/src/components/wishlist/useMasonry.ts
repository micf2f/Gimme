import { type CSSProperties, useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

/** Columns and the gap between cards (px) per breakpoint: 2 on phones, 3 on tablets, 4–5 on desktops */
const LAYOUTS = [
  { query: '(min-width: 1280px)', columns: 5, gap: 16 },
  { query: '(min-width: 1024px)', columns: 4, gap: 16 },
  { query: '(min-width: 640px)', columns: 3, gap: 12 },
] as const
const PHONE = { columns: 2, gap: 8 }

export type Rect = { left: number, top: number, width: number, height: number }

function subscribe(onChange: () => void) {
  const lists = LAYOUTS.map(layout => window.matchMedia(layout.query))
  lists.forEach(list => list.addEventListener('change', onChange))
  return () => lists.forEach(list => list.removeEventListener('change', onChange))
}
const currentLayout = () => LAYOUTS.findIndex(layout => window.matchMedia(layout.query).matches)

/**
 * Pinterest-style layout: cards keep their own height (columns end unevenly), and wish N goes into column
 * N % columns, so the order reads left to right, row by row (unlike CSS columns, which fill top to bottom),
 * and drag-and-drop can follow it.
 *
 * Cards are positioned absolutely (left / top / width) and stay direct siblings in list order, so per-theme
 * rules like `.wish-card:nth-child(even)` keep working. Heights are measured (ResizeObserver); until a card is
 * measured, `estimate(item, columnWidth)` stands in (photos have fixed aspect boxes, so it's close).
 */
export function useMasonry<T extends { id: string }>(items: T[], estimate: (item: T, columnWidth: number) => number) {
  const layoutIndex = useSyncExternalStore(subscribe, currentLayout, () => -1)
  const { columns, gap } = layoutIndex === -1 ? PHONE : LAYOUTS[layoutIndex]

  const [width, setWidth] = useState(0)
  const [heights, setHeights] = useState<Record<string, number>>({})
  const container = useRef<HTMLDivElement | null>(null)

  // The container's width (window resize, scrollbar appearing...)
  useLayoutEffect(() => {
    const element = container.current
    if (!element) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Every card's real height; one observer for all of them
  const cardObserver = useMemo(() => typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver((entries) => {
        setHeights((previous) => {
          let next = previous
          for (const entry of entries) {
            const element = entry.target as HTMLElement
            const id = element.dataset.masonryId
            if (!id || element.offsetHeight === previous[id]) continue
            if (next === previous) next = { ...previous }
            next[id] = element.offsetHeight
          }
          return next
        })
      }), [])
  useLayoutEffect(() => () => cardObserver?.disconnect(), [cardObserver])

  /** Ref for each card (also needs `data-masonry-id={item.id}`) */
  const measure = useCallback((element: HTMLElement | null) => {
    if (element) cardObserver?.observe(element)
  }, [cardObserver])

  const columnWidth = width > 0 ? (width - gap * (columns - 1)) / columns : 0

  const { positions, rects, height } = useMemo(() => {
    const tops: number[] = Array.from({ length: columns }, () => 0)
    const positions = new Map<string, CSSProperties>()
    const rects = new Map<string, Rect>()
    items.forEach((item, index) => {
      // Column by column in turn (user's choice): row 1 = wishes 1–5, wish 6 goes under 1, 7 under 2...
      // Columns still end at different heights (photos keep their shape), but the order never skips a column
      const column = index % columns
      positions.set(item.id, {
        position: 'absolute',
        left: column * (columnWidth + gap),
        top: tops[column],
        width: columnWidth,
        margin: 0,
      })
      const cardHeight = heights[item.id] ?? estimate(item, columnWidth)
      rects.set(item.id, { left: column * (columnWidth + gap), top: tops[column], width: columnWidth, height: cardHeight })
      tops[column] += cardHeight + gap
    })
    return { positions, rects, height: Math.max(0, ...tops) - gap }
  }, [items, columns, columnWidth, gap, heights, estimate])

  return {
    containerRef: container,
    /** The container's height: its cards are absolutely positioned */
    containerStyle: { position: 'relative', height: Math.max(height, 0) } as CSSProperties,
    /** Where a card goes */
    styleFor: (id: string) => positions.get(id),
    /** Where a card ends up (px, relative to the container), even while it's still sliding there */
    rectFor: (id: string) => rects.get(id),
    /** Every card's final place, in list order */
    rects,
    measure,
    /** False until the container was measured: render the cards hidden so nothing jumps */
    ready: width > 0,
  }
}
