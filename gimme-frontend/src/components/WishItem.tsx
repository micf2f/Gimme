import type { CSSProperties, ReactNode, Ref } from 'react'
import type { DraggableSyntheticListeners } from '@dnd-kit/core'
import { useTranslation } from 'react-i18next'
import { displayAspect, formatPrice, hostname, itemImageSrc, type Item } from '../api/items.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import { wishTitleClass, wishTitleGridClass } from './items/titleStyles.ts'
import { ReservedBadge, ReservedNote } from './ReservedMark.tsx'
import type { ThemeId, ViewId } from '../theme/themes.ts'

type Props = {
  item: Item
  view: ViewId
  /** Opens the details dialog */
  onOpen: (item: Item) => void
  /** Photo / card views: where the masonry grid puts the card, and its height measurer (useMasonry) */
  style?: CSSProperties
  measureRef?: Ref<HTMLElement>
  /** Owner's grid: drag-and-drop (MasonryGrid). Listeners go on the whole card; `dragging` = this card's
   * place while it's being dragged (shown faded) */
  dragListeners?: DraggableSyntheticListeners
  dragging?: boolean
}

/**
 * Draggable cards: no text selection, no "save image" callout or native image drag, no context menu on a
 * long press (that's how a drag starts on phones)
 */
const draggableClass = 'touch-manipulation select-none [-webkit-touch-callout:none] [&_img]:[-webkit-user-drag:none]'
const preventTouchMenu = (event: React.MouseEvent) => {
  if ((event.nativeEvent as PointerEvent).pointerType !== 'mouse') event.preventDefault()
}

/**
 * Shared card chrome; the funny theme tilts alternate cards.
 * wish-card / wish-photo / wish-body (+ data-view) are hooks for the per-theme signature styles in index.css
 */
export const cardBase
  = 'wish-card group relative overflow-hidden rounded-card border border-border bg-surface shadow-card transition duration-200 '
    + 'mono:border-transparent pink:border-transparent '
    + 'funny:border-2 funny:odd:-rotate-1 funny:even:rotate-1 funny:hover:rotate-0 funny:hover:-translate-y-1 '
    + 'neon:hover:border-cyan-400/60 strict:hover:border-muted/60 hover:-translate-y-0.5 '
    + 'forest:border-transparent burgundy:hover:border-gold/60'

/** Themes whose "reserved" badge sits in the middle of the photo (the others use a corner) */
const CENTRED_BADGE_THEMES: ThemeId[] = ['pink', 'funny', 'strict', 'neon', 'sky', 'cat']
const centredBadge = (theme: ThemeId) => CENTRED_BADGE_THEMES.includes(theme)

/**
 * The item's photo, or the theme icon (Kitty: the cat's head) on a soft background when there is none (per-theme placeholders come later).
 * `showTitle`: the photo-only view has no caption, so a photo-less wish writes its name under the icon, both centred.
 * `badge`: shown UNDER the icon (and the name), in its own strip, so a centred "reserved" badge never covers them
 *   (user's choice); photos ignore it.
 */
export function WishPhoto({ item, className = '', showTitle = false, badge }: { item: Item, className?: string, showTitle?: boolean, badge?: ReactNode }) {
  const { theme, themeDef } = useAppSettings()
  const src = itemImageSrc(item)
  const PlaceholderIcon = themeDef.icons.theme

  if (!src) {
    return (
      <div className={`wish-placeholder flex flex-col items-center justify-center bg-surface-2 px-1.5 sm:px-3 lg:px-4 ${className}`} aria-hidden='true'>
        {theme === 'cat'
          // Kitty: the cat's head instead of the theme icon
          ? <span className='kitty-head placeholder-icon block aspect-[112/98] w-2/5 max-w-28' />
          : <PlaceholderIcon className='placeholder-icon size-1/4 max-h-16 max-w-16 text-accent/40 burgundy:text-gold/40' />}
        {showTitle && (
          <p className={`wish-placeholder-title title-fit w-full text-center text-text ${badge ? 'line-clamp-2' : 'line-clamp-3'} ${wishTitleGridClass}`}>
            {item.title}
          </p>
        )}
        {/* A strip as wide as the tile (cancels the padding) that the badge centres in, like it does on a photo */}
        {badge && <div className='placeholder-badge relative -mx-1.5 h-10 shrink-0 self-stretch sm:-mx-3 sm:h-12 lg:-mx-4'>{badge}</div>}
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={item.title}
      loading='lazy'
      className={`block w-full bg-surface-2 object-cover transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
    />
  )
}

/**
 * Invisible button covering the whole card: the card's text stays real headings/paragraphs
 * (a <button> may only hold inline content), and it sits above the theme decorations so every pixel is clickable
 */
function OpenButton({ item, onOpen }: { item: Item, onOpen: Props['onOpen'] }) {
  const { t } = useTranslation()
  return (
    <button
      type='button'
      onClick={() => onOpen(item)}
      aria-haspopup='dialog'
      aria-label={t(item.isReserved ? 'wish.showDetailsReserved' : 'wish.showDetails', { title: item.title })}
      className='absolute inset-0 z-[4] cursor-pointer rounded-[inherit] focus-visible:outline-offset-[-3px]'
    />
  )
}

export default function WishItem({ item, view, onOpen, style, measureRef, dragListeners, dragging = false }: Props) {
  const { t } = useTranslation()
  const { theme, themeDef } = useAppSettings()
  const { link: LinkIcon, price: PriceIcon } = themeDef.icons
  // Photo and card views keep each photo's proportions; no photo → square placeholder
  const aspect = displayAspect(item)
  // Photo-less tile + a centred-badge theme: the badge goes in the placeholder, under its icon (and name)
  const badgeInPlaceholder = item.isReserved && centredBadge(theme) && !itemImageSrc(item)
  const placeholderBadge = badgeInPlaceholder ? <ReservedBadge /> : undefined
  const overPhotoBadge = item.isReserved && !badgeInPlaceholder ? <ReservedBadge /> : null
  const drag = dragListeners
    ? {
        ...dragListeners,
        'onContextMenu': preventTouchMenu,
        'data-dragging': dragging || undefined,
      }
    : {}
  const dragClass = dragListeners ? ` ${draggableClass} ${dragging ? 'opacity-30' : ''}` : ''

  if (view === 'photo') {
    return (
      <article
        title={item.isReserved ? t('wish.reservedSuffix', { title: item.title }) : item.title}
        data-view='photo'
        data-reserved={item.isReserved || undefined}
        className={`${cardBase} block${dragClass}`}
        style={style}
        ref={measureRef}
        data-masonry-id={item.id}
        {...drag}
      >
        <div style={{ aspectRatio: `1 / ${aspect}` }} className='wish-photo relative overflow-hidden'>
          {/* No photo: a centred badge goes under the icon and the name instead of over them */}
          <WishPhoto item={item} className='h-full' showTitle badge={placeholderBadge} />
          {overPhotoBadge}
        </div>
        <OpenButton item={item} onOpen={onOpen} />
      </article>
    )
  }

  if (view === 'card') {
    return (
      <article
        data-view='card'
        data-reserved={item.isReserved || undefined}
        className={`${cardBase} block${dragClass}`}
        style={style}
        ref={measureRef}
        data-masonry-id={item.id}
        {...drag}
      >
        <div style={{ aspectRatio: `1 / ${aspect}` }} className='wish-photo relative overflow-hidden'>
          {/* No photo: a centred badge goes under the icon instead of over it */}
          <WishPhoto item={item} className='h-full' badge={placeholderBadge} />
          {overPhotoBadge}
        </div>
        <div className='wish-body px-2 py-1.5 sm:px-3 sm:py-2 lg:px-4 lg:py-3'>
          <h3 className={`title-fit line-clamp-2 ${wishTitleGridClass}`}>
            {item.title}
          </h3>
          {/* Always a price line ("No price" when missing), like the details dialog.
              inline-flex so themes that centre the caption (Rose, Burgundy) centre icon + price together */}
          <p className='mt-1 inline-flex items-center gap-1 font-body text-[11px] sm:text-xs lg:text-sm'>
            <PriceIcon className='size-3 shrink-0 text-accent sm:size-3.5 lg:size-4' aria-hidden='true' />
            {item.price
              ? <span className='font-semibold text-text'>{formatPrice(item.price)}</span>
              : <span className='text-muted italic'>{t('wish.noPrice')}</span>}
          </p>
          {item.isReserved && <ReservedNote />}
        </div>
        <OpenButton item={item} onOpen={onOpen} />
      </article>
    )
  }

  // list: square photos
  return (
    <article data-view='list' data-reserved={item.isReserved || undefined} className={`${cardBase} flex items-stretch hover:translate-y-0 funny:odd:rotate-0 funny:even:rotate-0 mono:border-b-neutral-400 mono:pb-3 mono:hover:border-b-accent sm:mono:pb-4`}>
      <div className='wish-photo relative aspect-square w-24 shrink-0 overflow-hidden sm:w-40 lg:w-48'>
        {/* No photo: a centred badge goes under the icon instead of over it */}
        <WishPhoto item={item} className='h-full' badge={placeholderBadge} />
        {overPhotoBadge}
      </div>
      <div className='wish-body flex min-w-0 flex-1 flex-col justify-start gap-1.5 p-3 sm:gap-2 sm:p-5'>
        <h3 className={`title-fit line-clamp-2 ${wishTitleClass}`}>
          {item.title}
        </h3>
        {/* Price and shop lines are always there ("No price" / "No link" when missing), like the details dialog */}
        <p className='flex items-center gap-1.5 font-body text-sm sm:text-base'>
          <PriceIcon className='size-4 shrink-0 text-accent sm:size-5' aria-hidden='true' />
          {item.price
            ? <span className='font-semibold text-text'>{formatPrice(item.price)}</span>
            : <span className='text-muted italic'>{t('wish.noPrice')}</span>}
        </p>
        {item.isReserved && <ReservedNote />}
        {/* Plain text: the whole card opens the details, the real link is "Show in shop" there */}
        <p className='inline-flex w-fit max-w-full items-center gap-1.5 text-xs text-muted sm:text-sm'>
          <LinkIcon className='size-4 shrink-0' aria-hidden='true' />
          {item.url
            ? <span className='truncate'>{hostname(item.url)}</span>
            : <span className='italic'>{t('wish.noLink')}</span>}
        </p>
      </div>
      <OpenButton item={item} onOpen={onOpen} />
    </article>
  )
}
