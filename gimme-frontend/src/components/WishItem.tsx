import type { CSSProperties, ReactNode, Ref } from 'react'
import type { DraggableSyntheticListeners } from '@dnd-kit/core'
import { useTranslation } from 'react-i18next'
import { displayAspect, formatPrice, hostname, itemImageSrc, type Item, type Price } from '../api/items.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import type { ThemeId, ViewId } from '../theme/themes.ts'
import { ReservedBadge, ReservedNote } from './ReservedMark.tsx'
import { wishTitleClass, wishTitleGridClass } from './ui/textStyles.ts'

type Props = {
  item: Item
  view: ViewId
  onOpen: (item: Item) => void
  /** Photo / card views: the card's place in the masonry grid and its height measurer (useMasonry) */
  style?: CSSProperties
  measureRef?: Ref<HTMLElement>
  /** Owner's grid: drag-and-drop listeners; `dragging` = this card's place while it's dragged (shown faded) */
  dragListeners?: DraggableSyntheticListeners
  dragging?: boolean
}

/** No text selection, image callout, native image drag or long-press menu: a long press starts a drag on phones */
const draggableClass = 'touch-manipulation select-none [-webkit-touch-callout:none] [&_img]:[-webkit-user-drag:none]'
const preventTouchMenu = (event: React.MouseEvent) => {
  if ((event.nativeEvent as PointerEvent).pointerType !== 'mouse') event.preventDefault()
}

/** Card chrome; wish-card / wish-photo / wish-body (+ data-view) are hooks for the per-theme styles in index.css */
export const cardBase
  = 'wish-card group relative overflow-hidden rounded-card border border-border bg-surface shadow-card transition duration-200 '
    + 'mono:border-transparent pink:border-transparent '
    + 'funny:border-2 funny:odd:-rotate-1 funny:even:rotate-1 funny:hover:rotate-0 funny:hover:-translate-y-1 '
    + 'neon:hover:border-cyan-400/60 strict:hover:border-muted/60 hover:-translate-y-0.5 '
    + 'forest:border-transparent burgundy:hover:border-gold/60'

/** Themes whose "reserved" badge sits in the middle of the photo (the others use a corner) */
const CENTRED_BADGE_THEMES: ThemeId[] = ['pink', 'funny', 'strict', 'neon', 'sky', 'cat']

/** The price, or "No price" */
export function PriceText({ price }: { price: Price | null }) {
  const { t } = useTranslation()
  return price
    ? <span className='font-semibold text-text'>{formatPrice(price)}</span>
    : <span className='text-muted italic'>{t('wish.noPrice')}</span>
}

/**
 * The photo, or the theme's picture (`.placeholder-art`) on a soft background.
 * `showTitle`: the photo-only view has no caption, so a photo-less wish writes its name under the picture.
 * `badge`: in its own strip UNDER the picture and name, so a centred badge never covers them (user's choice).
 */
export function WishPhoto({ item, className = '', showTitle = false, badge }: { item: Item, className?: string, showTitle?: boolean, badge?: ReactNode }) {
  const src = itemImageSrc(item)

  if (!src) {
    return (
      <div className={`wish-placeholder flex flex-col items-center justify-center bg-surface-2 px-1.5 sm:px-3 lg:px-4 ${className}`} aria-hidden='true'>
        {/* Smaller with the name under it, so long names still fit on phones */}
        <span className={`placeholder-art placeholder-icon block aspect-square shrink-0 ${showTitle ? 'w-1/3 max-w-24' : 'w-2/5 max-w-28'}`} />
        {showTitle && (
          <p className={`wish-placeholder-title title-fit w-full text-center text-text ${badge ? 'line-clamp-2' : 'line-clamp-3'} ${wishTitleGridClass}`}>
            {item.title}
          </p>
        )}
        {/* As wide as the tile (cancels the padding), so the badge centres like on a photo */}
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

/** Invisible button over the whole card, above the theme decorations (a <button> may only hold inline content) */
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
  // A photo-less tile in a centred-badge theme: the badge goes under the picture
  const badgeUnder = item.isReserved && CENTRED_BADGE_THEMES.includes(theme) && !itemImageSrc(item)

  const photoBox = (className: string, photoStyle?: CSSProperties) => (
    <div style={photoStyle} className={`wish-photo relative overflow-hidden ${className}`}>
      <WishPhoto item={item} className='h-full' showTitle={view === 'photo'} badge={badgeUnder ? <ReservedBadge /> : undefined} />
      {item.isReserved && !badgeUnder && <ReservedBadge />}
    </div>
  )

  if (view === 'list') {
    return (
      <article data-view='list' data-reserved={item.isReserved || undefined} className={`${cardBase} flex items-stretch hover:translate-y-0 funny:odd:rotate-0 funny:even:rotate-0 mono:border-b-neutral-400 mono:pb-3 mono:hover:border-b-accent sm:mono:pb-4`}>
        {photoBox('aspect-square w-24 shrink-0 sm:w-40 lg:w-48')}
        <div className='wish-body flex min-w-0 flex-1 flex-col justify-start gap-1.5 p-3 sm:gap-2 sm:p-5'>
          <h3 className={`title-fit line-clamp-2 ${wishTitleClass}`}>{item.title}</h3>
          <p className='flex items-center gap-1.5 font-body text-sm sm:text-base'>
            <PriceIcon className='size-4 shrink-0 text-accent sm:size-5' aria-hidden='true' />
            <PriceText price={item.price} />
          </p>
          {item.isReserved && <ReservedNote />}
          {/* Plain text: the whole card opens the details, the real link is there */}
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

  return (
    <article
      title={view === 'photo' ? (item.isReserved ? t('wish.reservedSuffix', { title: item.title }) : item.title) : undefined}
      data-view={view}
      data-reserved={item.isReserved || undefined}
      className={`${cardBase} block${dragListeners ? ` ${draggableClass} ${dragging ? 'opacity-30' : ''}` : ''}`}
      style={style}
      ref={measureRef}
      data-masonry-id={item.id}
      {...dragListeners}
      onContextMenu={dragListeners ? preventTouchMenu : undefined}
      data-dragging={dragging || undefined}
    >
      {/* Photo and card views keep each photo's proportions; no photo → square placeholder */}
      {photoBox('', { aspectRatio: `1 / ${displayAspect(item)}` })}
      {view === 'card' && (
        <div className='wish-body px-2 py-1.5 sm:px-3 sm:py-2 lg:px-4 lg:py-3'>
          <h3 className={`title-fit line-clamp-2 ${wishTitleGridClass}`}>{item.title}</h3>
          {/* inline-flex: themes that centre the caption (Rose, Burgundy) centre icon + price together */}
          <p className='mt-1 inline-flex items-center gap-1 font-body text-[11px] sm:text-xs lg:text-sm'>
            <PriceIcon className='size-3 shrink-0 text-accent sm:size-3.5 lg:size-4' aria-hidden='true' />
            <PriceText price={item.price} />
          </p>
          {item.isReserved && <ReservedNote />}
        </div>
      )}
      <OpenButton item={item} onOpen={onOpen} />
    </article>
  )
}
