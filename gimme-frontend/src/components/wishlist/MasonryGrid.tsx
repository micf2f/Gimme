import { type CSSProperties, useCallback, useMemo, useRef, useState } from 'react'
import {
  type CollisionDetection,
  DndContext,
  DragOverlay,
  type DragMoveEvent,
  type DragStartEvent,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { displayAspect, type Item } from '../../api/items.ts'
import type { ViewId } from '../../theme/themes.ts'
import WishItem from '../WishItem.tsx'
import { useMasonry } from './useMasonry.ts'

type Props = {
  items: Item[]
  view: Exclude<ViewId, 'list'>
  onOpen: (item: Item) => void
  /** Owner only: drag-and-drop is on, called with every id in the new order after a drop */
  onReorder?: (ids: string[]) => void
}

// Height guesses until a card is measured: the photo box, plus the caption in card view
const estimatePhoto = (item: Item, width: number) => width * displayAspect(item)
const estimateCard = (item: Item, width: number) => width * displayAspect(item) + (item.isReserved ? 90 : 64)

// Cards slide to their new places while the order changes
const SLIDE = 'left 200ms ease, top 200ms ease'
// After a move, wait for the slide before the next one, so cards don't swap back and forth under the pointer
const MOVE_COOLDOWN_MS = 220

const moveId = (ids: string[], id: string, toId: string) => {
  const from = ids.indexOf(id)
  const to = ids.indexOf(toId)
  if (from === -1 || to === -1 || from === to) return ids
  const next = [...ids]
  next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}

/**
 * Photo / card views: Pinterest-style masonry (useMasonry). With `onReorder` the owner can drag wishes:
 * mouse = just grab a card (a short click still opens it), touch = press and hold ~0.5 s (a swipe still scrolls).
 * While dragging, the order changes live and the masonry re-flows; the dragged card follows the pointer
 * (DragOverlay) and its place shows faded.
 */
export default function MasonryGrid({ items, view, onOpen, onReorder }: Props) {
  // The order while a drag is going on; null = the order from props
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  const dragOrderRef = useRef<string[] | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const lastMoveAt = useRef(0)
  const justDropped = useRef(false)

  const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items])
  const shown = useMemo(
    () => dragOrder ? dragOrder.map(id => byId.get(id)).filter((item): item is Item => Boolean(item)) : items,
    [dragOrder, byId, items],
  )

  const { containerRef, containerStyle, styleFor, rects, measure, ready } = useMasonry(shown, view === 'card' ? estimateCard : estimatePhoto)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 500, tolerance: 8 } }),
  )

  // Which card is under the pointer, from the cards' FINAL places (the DOM is mid-slide most of the time)
  const collisionDetection = useCallback<CollisionDetection>(({ pointerCoordinates }) => {
    const container = containerRef.current
    if (!pointerCoordinates || !container) return []
    const box = container.getBoundingClientRect()
    const x = pointerCoordinates.x - box.left
    const y = pointerCoordinates.y - box.top
    for (const [id, rect] of rects) {
      if (x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height) return [{ id }]
    }
    return []
  }, [containerRef, rects])

  const setOrder = (order: string[] | null) => {
    dragOrderRef.current = order
    setDragOrder(order)
  }

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    setActiveId(String(active.id))
    setOrder(items.map(item => item.id))
    // A tiny buzz on phones: the long press worked
    if (typeof TouchEvent !== 'undefined' && activatorEvent instanceof TouchEvent) navigator.vibrate?.(10)
  }

  // On every pointer move (not only when the card under it changes): a card reached during the cooldown
  // still gets its turn as soon as the pointer moves again
  const onDragMove = ({ active, over }: DragMoveEvent) => {
    if (!over || over.id === active.id || !dragOrderRef.current) return
    if (Date.now() - lastMoveAt.current < MOVE_COOLDOWN_MS) return
    lastMoveAt.current = Date.now()
    setOrder(moveId(dragOrderRef.current, String(active.id), String(over.id)))
  }

  const finish = (save: boolean) => {
    const order = dragOrderRef.current
    const changed = order && order.some((id, index) => id !== items[index]?.id)
    // The parent updates its list in the same render, so nothing jumps back
    if (save && order && changed) onReorder?.(order)
    setOrder(null)
    setActiveId(null)
    // The mouse-up after a drag must not count as a click that opens the wish
    justDropped.current = true
    window.setTimeout(() => {
      justDropped.current = false
    }, 150)
  }

  const open = useCallback((item: Item) => {
    if (!justDropped.current) onOpen(item)
  }, [onOpen])

  const activeItem = activeId ? byId.get(activeId) : undefined
  const containerProps = {
    ref: containerRef,
    style: { ...containerStyle, visibility: ready ? undefined : 'hidden' } as CSSProperties,
  }

  if (!onReorder) {
    return (
      <div {...containerProps}>
        {shown.map(item => <WishItem key={item.id} item={item} view={view} onOpen={onOpen} style={styleFor(item.id)} measureRef={measure} />)}
      </div>
    )
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={() => finish(true)}
      onDragCancel={() => finish(false)}
      autoScroll={{ threshold: { x: 0, y: 0.15 } }}
    >
      <div {...containerProps}>
        {shown.map(item => (
          <DraggableWish
            key={item.id}
            item={item}
            view={view}
            onOpen={open}
            style={{ ...styleFor(item.id), transition: activeId ? SLIDE : undefined }}
            measureRef={measure}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
        {activeItem && (
          <div className='rotate-2 cursor-grabbing drop-shadow-xl'>
            <WishItem item={activeItem} view={view} onOpen={() => {}} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

type DraggableProps = {
  item: Item
  view: Exclude<ViewId, 'list'>
  onOpen: (item: Item) => void
  style: CSSProperties
  measureRef: (element: HTMLElement | null) => void
}

/** One card that can be dragged and dropped onto (both by its id) */
function DraggableWish({ item, view, onOpen, style, measureRef }: DraggableProps) {
  const { setNodeRef: setDragRef, listeners, isDragging } = useDraggable({ id: item.id })
  const { setNodeRef: setDropRef } = useDroppable({ id: item.id })
  const ref = useCallback((element: HTMLElement | null) => {
    setDragRef(element)
    setDropRef(element)
    measureRef(element)
  }, [setDragRef, setDropRef, measureRef])

  return (
    <WishItem
      item={item}
      view={view}
      onOpen={onOpen}
      style={style}
      measureRef={ref}
      dragListeners={listeners}
      dragging={isDragging}
    />
  )
}
