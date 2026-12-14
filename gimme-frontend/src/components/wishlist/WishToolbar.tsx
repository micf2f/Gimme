import { useTranslation } from 'react-i18next'
import { ArrowDownIcon, ArrowUpIcon, CalendarDaysIcon, ChevronDownIcon, EyeSlashIcon } from '@heroicons/react/24/solid'
import { useAppSettings } from '../../theme/settingsContext.ts'
import type { Icon } from '../../theme/themes.ts'
import Dropdown, { MenuOption } from '../ui/Dropdown.tsx'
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
 * Guest page: Date and Price sorts (one at a time; each cycles its two directions, then off = the owner's order),
 * "Hide reserved", and with 2+ currencies a currency picker joined to Price: [Price ↑ | All ▾].
 */
export default function WishToolbar({ sort, setSort, hideReserved, setHideReserved, currencies, currency, setCurrency }: Props) {
  const { t } = useTranslation()
  const { themeDef } = useAppSettings()
  const byDate = sort === 'newest' || sort === 'oldest'
  const priceButton = (
    <SortButton
      icon={themeDef.icons.price}
      active={sort === 'price-asc' || sort === 'price-desc'}
      idleLabel={t('common.price')}
      activeLabel={sort === 'price-desc' ? t('toolbar.priceDesc') : t('toolbar.priceAsc')}
      descending={sort === 'price-desc'}
      onClick={() => setSort(nextSort.price(sort))}
      joined={currencies.length > 1}
    />
  )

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
              {priceButton}
              <CurrencyPicker currencies={currencies} currency={currency} onPick={setCurrency} />
            </div>
          )
        : priceButton}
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
  icon: Icon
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

/** Right half of the Price pair: the list's currencies with how many wishes each has; a pick shows only those */
function CurrencyPicker({ currencies, currency, onPick }: {
  currencies: CurrencyCount[]
  currency: string | null
  onPick: (currency: string | null) => void
}) {
  const { t } = useTranslation()
  const options = [
    { code: null, label: t('common.allCurrencies') },
    ...currencies.map(({ code, count }) => ({ code, label: `${code} · ${count}` })),
  ]

  return (
    <Dropdown
      buttonClass={`${controlClass} ${currency ? `${activeClass} border-l-current/35 burgundy:border-l-current/35` : idleClass} ${joinedRight} gap-1`}
      label={t('toolbar.currencyLabel', { currency: currency ?? t('common.allCurrencies') })}
      title={t('toolbar.currencyTitle')}
      menuClass='max-h-72 w-52 overflow-y-auto'
      button={open => (
        <>
          {currency ?? t('toolbar.all')}
          <ChevronDownIcon className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden='true' />
        </>
      )}
    >
      {close => options.map(({ code, label }) => (
        <MenuOption
          key={code ?? 'all'}
          active={code === currency}
          onSelect={() => {
            onPick(code)
            close()
          }}
        >
          <span className='flex-1'>{label}</span>
        </MenuOption>
      ))}
    </Dropdown>
  )
}
