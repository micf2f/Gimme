import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownIcon, ArrowUpIcon, CalendarDaysIcon, CheckIcon, ChevronDownIcon, EyeSlashIcon } from '@heroicons/react/24/solid'
import { useAppSettings } from '../../theme/settingsContext.ts'
import { useDismiss } from '../../utils/useDismiss.ts'
import type { CurrencyCount, SortId, useWishFilters } from './wishFilters.ts'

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
 * A list with 2+ currencies gets a currency picker joined to the Price button: [Price ↑ | All ▾].
 */
export default function WishToolbar({ sort, setSort, hideReserved, setHideReserved, currencies, currency, setCurrency }: Props) {
  const { t } = useTranslation()
  const { themeDef } = useAppSettings()
  const byDate = sort === 'newest' || sort === 'oldest'
  const byPrice = sort === 'price-asc' || sort === 'price-desc'

  return (
    <div className='mb-4 flex flex-wrap items-center gap-2 sm:mb-5' role='toolbar' aria-label={t('toolbar.label')}>
      <SortButton
        icon={CalendarDaysIcon}
        active={byDate}
        idleLabel={t('toolbar.date')}
        activeLabel={sort === 'oldest' ? t('toolbar.oldest') : t('toolbar.newest')}
        descending={sort !== 'oldest'}
        onClick={() => setSort(nextSort.date(sort))}
      />
      {currencies.length > 1
        ? (
            <div className='flex'>
              <SortButton
                icon={themeDef.icons.price}
                active={byPrice}
                idleLabel={t('common.price')}
                activeLabel={sort === 'price-desc' ? t('toolbar.priceDesc') : t('toolbar.priceAsc')}
                descending={sort === 'price-desc'}
                onClick={() => setSort(nextSort.price(sort))}
                joined
              />
              <CurrencyPicker currencies={currencies} currency={currency} onPick={setCurrency} />
            </div>
          )
        : (
            <SortButton
              icon={themeDef.icons.price}
              active={byPrice}
              idleLabel={t('common.price')}
              activeLabel={sort === 'price-desc' ? t('toolbar.priceDesc') : t('toolbar.priceAsc')}
              descending={sort === 'price-desc'}
              onClick={() => setSort(nextSort.price(sort))}
            />
          )}
      <button
        type='button'
        aria-pressed={hideReserved}
        onClick={() => setHideReserved(!hideReserved)}
        className={`${controlClass} ${hideReserved ? activeClass : idleClass}`}
      >
        <EyeSlashIcon className='size-4' aria-hidden='true' />
        {t('toolbar.hideReserved')}
      </button>
    </div>
  )
}

/** Left half of a joined pair: square right corners, the right half draws the shared border */
const joinedLeft = 'rounded-r-none!'
const joinedRight = 'rounded-l-none! -ml-px funny:-ml-0.5'

function SortButton({ icon: Icon, active, idleLabel, activeLabel, descending, onClick, joined = false }: {
  icon: typeof CalendarDaysIcon
  active: boolean
  idleLabel: string
  activeLabel: string
  descending: boolean
  onClick: () => void
  joined?: boolean
}) {
  const { t } = useTranslation()
  const Arrow = descending ? ArrowDownIcon : ArrowUpIcon
  return (
    <button
      type='button'
      aria-pressed={active}
      title={active ? t('toolbar.changeOrder') : t('toolbar.sortBy', { what: idleLabel.toLowerCase() })}
      onClick={onClick}
      className={`${controlClass} ${active ? activeClass : idleClass} ${joined ? joinedLeft : ''}`}
    >
      <Icon className='size-4' aria-hidden='true' />
      {active ? activeLabel : idleLabel}
      {active && <Arrow className='size-3.5' aria-hidden='true' />}
    </button>
  )
}

/**
 * Right half of the Price pair: "All ▾" / "USD ▾", a menu of the list's currencies with how many wishes each has.
 * A picked currency shows only wishes priced in it (no conversion); "All currencies" is the default.
 */
function CurrencyPicker({ currencies, currency, onPick }: {
  currencies: CurrencyCount[]
  currency: string | null
  onPick: (currency: string | null) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)

  const options = [
    { code: null, label: t('common.allCurrencies') },
    ...currencies.map(({ code, count }) => ({ code, label: `${code} · ${count}` })),
  ]

  return (
    <div ref={rootRef} className='relative'>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={t('toolbar.currencyLabel', { currency: currency ?? t('common.allCurrencies') })}
        title={t('toolbar.currencyTitle')}
        onClick={() => setOpen(o => !o)}
        className={`${controlClass} ${currency ? `${activeClass} border-l-current/35 burgundy:border-l-current/35` : idleClass} ${joinedRight} gap-1`}
      >
        {currency ?? t('toolbar.all')}
        <ChevronDownIcon className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden='true' />
      </button>

      {open && (
        <ul
          role='menu'
          className='absolute right-0 z-30 mt-2 max-h-72 w-52 overflow-y-auto rounded-card border border-border bg-surface p-1.5 shadow-card funny:border-2'
        >
          {options.map(({ code, label }) => {
            const active = code === currency
            return (
              <li key={code ?? 'all'} role='none'>
                <button
                  type='button'
                  role='menuitemradio'
                  aria-checked={active}
                  onClick={() => {
                    onPick(code)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 ${
                    active ? 'font-semibold text-text' : 'text-muted'
                  }`}
                >
                  <span className='flex-1'>{label}</span>
                  <CheckIcon className={`size-4 shrink-0 text-accent ${active ? '' : 'invisible'}`} aria-hidden='true' />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
