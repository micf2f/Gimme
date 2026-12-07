import { ArrowDownIcon, ArrowUpIcon, CalendarDaysIcon, EyeSlashIcon } from '@heroicons/react/24/solid'
import { useAppSettings } from '../../theme/settingsContext.ts'
import type { SortId, useWishFilters } from './wishFilters.ts'

const controlClass
  = 'inline-flex h-9 cursor-pointer items-center gap-2 rounded-control border px-3 text-sm whitespace-nowrap transition-colors funny:border-2 sm:h-8'
const activeClass = 'border-accent bg-accent text-accent-contrast burgundy:border-gold burgundy:bg-gold'
const idleClass = 'border-border bg-surface text-muted hover:bg-surface-2 hover:text-text'

type Props = ReturnType<typeof useWishFilters>

/** Each sort button cycles through its two directions, then back to the default (off) */
const nextSort: Record<'date' | 'price', (sort: SortId) => SortId> = {
  date: sort => sort === 'newest' ? 'oldest' : sort === 'oldest' ? 'default' : 'newest',
  price: sort => sort === 'price-asc' ? 'price-desc' : sort === 'price-desc' ? 'default' : 'price-asc',
}

/**
 * Guest page toolbar: Date and Price sort buttons (separate, one active at a time: newest → oldest → off,
 * low → high → high → low → off) + "Hide reserved" toggle. Off = the owner’s own order (drag-and-drop).
 */
export default function WishToolbar({ sort, setSort, hideReserved, setHideReserved }: Props) {
  const { themeDef } = useAppSettings()
  const byDate = sort === 'newest' || sort === 'oldest'
  const byPrice = sort === 'price-asc' || sort === 'price-desc'

  return (
    <div className='mb-4 flex flex-wrap items-center gap-2 sm:mb-5' role='toolbar' aria-label='Sort and filter wishes'>
      <SortButton
        icon={CalendarDaysIcon}
        active={byDate}
        idleLabel='Date'
        activeLabel={sort === 'oldest' ? 'Oldest first' : 'Newest first'}
        descending={sort !== 'oldest'}
        onClick={() => setSort(nextSort.date(sort))}
      />
      <SortButton
        icon={themeDef.icons.price}
        active={byPrice}
        idleLabel='Price'
        activeLabel={sort === 'price-desc' ? 'Price: high to low' : 'Price: low to high'}
        descending={sort === 'price-desc'}
        onClick={() => setSort(nextSort.price(sort))}
      />
      <button
        type='button'
        aria-pressed={hideReserved}
        onClick={() => setHideReserved(!hideReserved)}
        className={`${controlClass} ${hideReserved ? activeClass : idleClass}`}
      >
        <EyeSlashIcon className='size-4' aria-hidden='true' />
        Hide reserved
      </button>
    </div>
  )
}

function SortButton({ icon: Icon, active, idleLabel, activeLabel, descending, onClick }: {
  icon: typeof CalendarDaysIcon
  active: boolean
  idleLabel: string
  activeLabel: string
  descending: boolean
  onClick: () => void
}) {
  const Arrow = descending ? ArrowDownIcon : ArrowUpIcon
  return (
    <button
      type='button'
      aria-pressed={active}
      title={active ? 'Click to change the order' : `Sort by ${idleLabel.toLowerCase()}`}
      onClick={onClick}
      className={`${controlClass} ${active ? activeClass : idleClass}`}
    >
      <Icon className='size-4' aria-hidden='true' />
      {active ? activeLabel : idleLabel}
      {active && <Arrow className='size-3.5' aria-hidden='true' />}
    </button>
  )
}
