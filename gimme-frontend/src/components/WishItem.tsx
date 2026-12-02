import { formatPrice, type Wish } from '../data/mockWishes.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import { ReservedBadge, ReservedNote } from './ReservedMark.tsx'
import type { ViewId } from '../theme/themes.ts'

type Props = {
  wish: Wish
  view: ViewId
}

/**
 * Shared card chrome; the funny theme tilts alternate cards.
 * wish-card / wish-photo / wish-body (+ data-view) are hooks for the per-theme signature styles in index.css
 */
const cardBase
  = 'wish-card group relative overflow-hidden rounded-card border border-border bg-surface shadow-card transition duration-200 '
    + 'mono:border-transparent pink:border-transparent '
    + 'funny:border-2 funny:odd:-rotate-1 funny:even:rotate-1 funny:hover:rotate-0 funny:hover:-translate-y-1 '
    + 'neon:hover:border-cyan-400/60 strict:hover:border-muted/60 hover:-translate-y-0.5 '
    + 'forest:border-transparent burgundy:hover:border-gold/60'

function Photo({ wish, className = '' }: { wish: Wish, className?: string }) {
  return (
    <img
      src={wish.image}
      alt={wish.title}
      loading='lazy'
      className={`block w-full bg-surface-2 object-cover transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
    />
  )
}

export default function WishItem({ wish, view }: Props) {
  const { themeDef } = useAppSettings()
  const { link: LinkIcon, price: PriceIcon } = themeDef.icons

  if (view === 'photo') {
    return (
      <a
        href={wish.url}
        target='_blank'
        rel='noreferrer'
        title={wish.reserved ? `${wish.title} (reserved)` : wish.title}
        data-view='photo'
        data-reserved={wish.reserved || undefined}
        className={`${cardBase} mb-3 block break-inside-avoid sm:mb-4`}
      >
        <div style={{ aspectRatio: `1 / ${wish.aspect}` }} className='wish-photo relative overflow-hidden'>
          <Photo wish={wish} className='h-full' />
          {wish.reserved && <ReservedBadge />}
        </div>
      </a>
    )
  }

  if (view === 'card') {
    return (
      <a
        href={wish.url}
        target='_blank'
        rel='noreferrer'
        data-view='card'
        data-reserved={wish.reserved || undefined}
        className={`${cardBase} mb-3 block break-inside-avoid sm:mb-4`}
      >
        <div style={{ aspectRatio: `1 / ${wish.aspect}` }} className='wish-photo relative overflow-hidden'>
          <Photo wish={wish} className='h-full' />
          {wish.reserved && <ReservedBadge />}
        </div>
        <div className='wish-body px-3 py-2.5 sm:px-4 sm:py-3'>
          <h3 className='line-clamp-2 font-display text-sm leading-snug font-semibold sm:text-[15px] mono:font-normal sky:font-bold pink:font-normal pink:text-base forest:font-normal forest:text-[13px] forest:uppercase forest:tracking-[0.12em] sm:forest:text-sm burgundy:font-elegant burgundy:italic burgundy:font-semibold burgundy:text-[17px] burgundy:tracking-wide sm:burgundy:text-lg'>
            {wish.title}
          </h3>
          {/* inline-flex so themes that centre the caption (Rose, Burgundy) centre icon + price together */}
          <p className='mt-1 inline-flex items-center gap-1 font-body text-xs font-semibold text-text sm:text-sm'>
            <PriceIcon className='size-3.5 shrink-0 text-accent sm:size-4' aria-hidden='true' />
            {formatPrice(wish)}
          </p>
          {wish.reserved && <ReservedNote />}
        </div>
      </a>
    )
  }

  // list
  return (
    <article data-view='list' data-reserved={wish.reserved || undefined} className={`${cardBase} flex items-stretch hover:translate-y-0 funny:odd:rotate-0 funny:even:rotate-0 mono:border-b-neutral-400 mono:pb-3 mono:hover:border-b-accent sm:mono:pb-4`}>
      <div className='wish-photo relative aspect-square w-24 shrink-0 overflow-hidden sm:w-40 lg:w-48'>
        <Photo wish={wish} className='h-full' />
        {wish.reserved && <ReservedBadge />}
      </div>
      <div className='wish-body flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-3 sm:gap-2 sm:p-5'>
        <h3 className='line-clamp-2 font-display text-base leading-snug font-semibold sm:text-xl mono:font-normal sky:font-bold pink:font-normal forest:font-normal forest:uppercase forest:tracking-[0.12em] sm:forest:text-lg burgundy:font-elegant burgundy:italic burgundy:font-semibold burgundy:text-xl burgundy:tracking-wide sm:burgundy:text-2xl'>
          {wish.title}
        </h3>
        <p className='flex items-center gap-1.5 font-body text-sm font-semibold text-text sm:text-base'>
          <PriceIcon className='size-4 shrink-0 text-accent sm:size-5' aria-hidden='true' />
          {formatPrice(wish)}
        </p>
        {wish.reserved && <ReservedNote />}
        <a
          href={wish.url}
          target='_blank'
          rel='noreferrer'
          className='inline-flex w-fit items-center gap-1.5 text-xs text-muted underline-offset-4 hover:text-text hover:underline sm:text-sm'
        >
          <LinkIcon className='size-4' aria-hidden='true' />
          <span className='truncate'>{new URL(wish.url).hostname}</span>
        </a>
      </div>
    </article>
  )
}
