import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from '../../api/items.ts'
import { useAppSettings } from '../../theme/settingsContext.ts'
import type { ViewId } from '../../theme/themes.ts'
import Button from '../ui/Button.tsx'
import WishItem from '../WishItem.tsx'
import MasonryGrid from './MasonryGrid.tsx'

/** Pieces shared by the owner's wishlist and the guest page, so both always look the same */

/**
 * "Meow's wishlist" heading row; `children` = the right side (count, buttons).
 * Phone: heading on one line, the right side below. Tablet/desktop: all in one row.
 */
export function WishlistHeading({ nickname, children }: { nickname: string | undefined, children?: ReactNode }) {
  const { t } = useTranslation()
  const { themeDef } = useAppSettings()
  const ThemeIcon = themeDef.icons.theme

  return (
    <div className='mb-4 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:mb-8'>
      <div className='flex min-w-0 items-center gap-3'>
        <h2 className='flex min-w-0 items-center gap-2 text-2xl leading-tight sm:text-3xl lg:text-4xl mono:font-normal sky:font-bold cat:font-bold strict:font-semibold neon:font-bold neon:uppercase neon:tracking-wide funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.16em] forest:text-xl sm:forest:text-2xl lg:forest:text-3xl burgundy:font-normal burgundy:text-3xl sm:burgundy:text-4xl lg:burgundy:text-5xl'>
          <ThemeIcon className='size-6 text-accent sm:size-7 burgundy:text-gold' aria-hidden='true' />
          {/* One line on phones (long nicknames end with …), wraps normally on bigger screens.
              truncate clips overflow, so py/pr give script fonts (e.g. Pacifico's long f) room for
              their descenders and overhangs; bigger screens don't clip at all */}
          <span className='min-w-0 truncate py-[0.15em] pr-[0.08em] sm:overflow-visible sm:break-words sm:whitespace-normal'>
            {t('wishlist.heading', { nickname })}
          </span>
        </h2>
      </div>
      {children && <div className='flex shrink-0 items-center gap-2 sm:gap-3'>{children}</div>}
    </div>
  )
}

/** Photo / card views: Pinterest-style masonry (2 columns on phones, 3 on tablets, 4–5 on desktops); list view: one centred column */
export function WishGrid({ items, view, onOpen, onReorder }: {
  items: Item[]
  view: ViewId
  onOpen: (item: Item) => void
  /** Owner only: drag-and-drop in photo / card views (list view just follows the order) */
  onReorder?: (ids: string[]) => void
}) {
  if (view === 'list') {
    return (
      <div className='mx-auto flex max-w-3xl flex-col gap-3 sm:gap-4'>
        {items.map(item => <WishItem key={item.id} item={item} view={view} onOpen={onOpen} />)}
      </div>
    )
  }
  return <MasonryGrid items={items} view={view} onOpen={onOpen} onReorder={onReorder} />
}

/** Grey placeholders while the list loads */
export function ListSkeleton() {
  const { t } = useTranslation()
  return (
    <div className='columns-2 gap-2 sm:columns-3 sm:gap-3 lg:columns-4 lg:gap-4 xl:columns-5' aria-busy='true' aria-label={t('wishlist.loading')}>
      {[1.2, 0.8, 1, 1.4, 0.9].map((aspect, i) => (
        <div
          key={i}
          style={{ aspectRatio: `1 / ${aspect}` }}
          className='mb-2 animate-pulse break-inside-avoid rounded-card bg-surface-2 sm:mb-3 lg:mb-4'
        />
      ))}
    </div>
  )
}

/** Dashed box for "no wishes yet" (icon, title, text, optional button) */
export function EmptyState({ title, text, children }: { title: string, text: string, children?: ReactNode }) {
  const { themeDef } = useAppSettings()
  const ThemeIcon = themeDef.icons.theme

  return (
    <div className='mx-auto flex max-w-md flex-col items-center gap-4 rounded-card border border-dashed border-border bg-surface/60 px-6 py-12 text-center sm:py-16 funny:border-2'>
      <ThemeIcon className='size-12 text-accent/60 burgundy:text-gold/70' aria-hidden='true' />
      <div className='flex flex-col gap-1'>
        <p className='font-display text-xl text-text sm:text-2xl mono:font-normal forest:uppercase forest:tracking-[0.12em] forest:text-lg burgundy:font-elegant burgundy:italic'>
          {title}
        </p>
        <p className='text-sm text-muted'>{text}</p>
      </div>
      {children}
    </div>
  )
}

/** "Hide reserved" is on and nothing is left */
export function AllReserved({ onShow, currency }: { onShow: () => void, currency?: string | null }) {
  const { t } = useTranslation()
  return (
    <EmptyState
      title={t('shared.allReservedTitle')}
      text={currency ? t('shared.allReservedInCurrency', { currency }) : t('shared.allReservedText')}
    >
      <Button variant='secondary' onClick={onShow}>{t('shared.showReserved')}</Button>
    </EmptyState>
  )
}
