import { useState, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import {
  ArrowUpRightIcon,
  CalendarDaysIcon,
  ChatBubbleBottomCenterTextIcon,
  GiftIcon,
  HeartIcon,
  LinkIcon,
  LockClosedIcon,
  LockOpenIcon,
  PencilSquareIcon,
  ShoppingBagIcon,
  TrashIcon,
} from '@heroicons/react/24/solid'
import { ApiError } from '../../api/client.ts'
import { displayAspect, formatPrice, hostname, itemsApi, type Item, type RemoveReason } from '../../api/items.ts'
import { currentLocale } from '../../i18n/index.ts'
import { errorText } from '../../i18n/messages.ts'
import { useAppSettings } from '../../theme/settingsContext.ts'
import { ReservedBadge } from '../ReservedMark.tsx'
import { cardBase, WishPhoto } from '../WishItem.tsx'
import Button from '../ui/Button.tsx'
import FormAlert from '../ui/FormAlert.tsx'
import Modal from '../ui/Modal.tsx'
import ItemForm from './ItemForm.tsx'
import ReserveForm from './ReserveForm.tsx'
import { wishTitleLargeClass } from './titleStyles.ts'

type Props = {
  /** Item to show; omitted = "add a wish" form */
  item?: Item
  /** Guest on a shared wishlist: details + Reserve (needs `shareSlug`) instead of Edit / Remove */
  guest?: boolean
  shareSlug?: string
  /** Guest view of the visitor's OWN wishlist: no Reserve button */
  ownList?: boolean
  onClose: () => void
  onCreated?: (item: Item) => void
  onUpdated?: (item: Item) => void
  onDeleted?: (id: string) => void
  /** Something changed on the server (e.g. a guest reserved the item): reload the list */
  onStale?: () => void
}

type Step = 'details' | 'edit' | 'confirm-delete' | 'reserve'

/**
 * One dialog for everything about a wish: details (photo + info), edit form, remove confirmation.
 * Without `item` it's the "add a wish" form. With `guest` it only shows the details, with a Reserve button.
 */
export default function ItemDialog({ item, guest = false, shareSlug = '', ownList = false, onClose, onCreated, onUpdated, onDeleted, onStale }: Props) {
  const { t } = useTranslation()
  const [step, setStep] = useState<Step>('details')

  if (guest && item) {
    if (step === 'reserve') {
      return (
        <Modal title={t('wish.reserve')} onClose={onClose}>
          <ReserveForm slug={shareSlug} item={item} onBack={() => setStep('details')} onClose={onClose} onStale={onStale} />
        </Modal>
      )
    }
    return (
      <Modal size='xl' title={item.title} hideTitle onClose={onClose}>
        <ItemDetails
          item={item}
          // The owner previewing their own list: taken wishes show nothing at the bottom
          actions={ownList && item.isReserved ? null : <GuestActions item={item} ownList={ownList} onReserve={() => setStep('reserve')} />}
        />
      </Modal>
    )
  }

  if (!item) {
    return (
      <Modal size='lg' title={t('wish.addTitle')} onClose={onClose}>
        <ItemForm
          onSaved={(created) => {
            onCreated?.(created)
            onClose()
          }}
          onCancel={onClose}
          onConflict={onStale}
        />
      </Modal>
    )
  }

  if (step === 'edit') {
    return (
      <Modal size='lg' title={t('wish.editTitle')} onClose={onClose}>
        <ItemForm
          item={item}
          onSaved={(updated) => {
            onUpdated?.(updated)
            setStep('details')
          }}
          onCancel={() => setStep('details')}
          onConflict={onStale}
        />
      </Modal>
    )
  }

  if (step === 'confirm-delete') {
    return <ConfirmDelete item={item} onBack={() => setStep('details')} onClose={onClose} onDeleted={onDeleted} onStale={onStale} />
  }

  return (
    <Modal size='xl' title={item.title} hideTitle onClose={onClose}>
      <ItemDetails
        item={item}
        actions={<OwnerActions item={item} onEdit={() => setStep('edit')} onDelete={() => setStep('confirm-delete')} />}
      />
    </Modal>
  )
}

/** Photo + info; `actions` go at the bottom of the info column (owner: Edit / Remove, guest: Reserve) */
function ItemDetails({ item, actions }: { item: Item, actions: ReactNode }) {
  const { t } = useTranslation()
  const status = item.isReserved ? 'reserved' : 'free'
  const { themeDef } = useAppSettings()
  const PriceIcon = themeDef.icons.price

  return (
    <div className='grid gap-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] sm:gap-7'>
      {/* The photo wears the theme's card look (polaroid, cloud, leaf, gold frame…) via the same hooks as the list */}
      <div className='mx-auto w-full max-w-72 sm:max-w-none'>
        <div data-view='photo' data-reserved={item.isReserved || undefined} className={`${cardBase} hover:translate-y-0`}>
          <div style={{ aspectRatio: `1 / ${displayAspect(item)}` }} className='wish-photo relative overflow-hidden'>
            <WishPhoto item={item} className='h-full' />
            {item.isReserved && <ReservedBadge />}
          </div>
        </div>
      </div>

      <div className='flex min-w-0 flex-col gap-4'>
        {/* pr: keeps long names clear of the floating × on desktop */}
        <h3 className={`sm:pr-10 ${wishTitleLargeClass}`}>{item.title}</h3>

        {/* Every detail is always shown, with a clear "none" when it's missing, so the dialog never looks empty */}
        <div className='flex flex-col gap-3'>
          {/* Status as a label: filled theme accent when reserved, neutral grey when still free */}
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs font-semibold sm:text-sm funny:border-2 neon:font-mono ${
                item.isReserved
                  ? 'border-accent bg-accent text-accent-contrast burgundy:border-gold burgundy:bg-gold'
                  // Neutral grey on purpose (user's choice), not a theme token: free should look quiet in every theme.
                  // Translucent grey works on light and dark pages; dark themes get a lighter text for contrast
                  : 'border-neutral-500/30 bg-neutral-500/15 text-neutral-600 strict:text-neutral-300 neon:text-neutral-300 burgundy:text-neutral-300'
              }`}
            >
              {item.isReserved
                ? <LockClosedIcon className='size-3.5' aria-hidden='true' />
                : <LockOpenIcon className='size-3.5' aria-hidden='true' />}
              {/* The theme's own word, else the default (status.<theme>.* / status.* in src/lang) */}
              {t([`status.${themeDef.id}.${status}`, `status.${status}`])}
            </span>
          </div>

          {/* The price is the one big line; the rest share one small, quiet style */}
          <InfoLine icon={PriceIcon} large={Boolean(item.price)}>
            {item.price
              ? <span className='font-semibold'>{formatPrice(item.price)}</span>
              : <Missing>{t('wish.noPrice')}</Missing>}
          </InfoLine>

          <InfoLine icon={ShoppingBagIcon}>
            {item.url ? <ShopLink url={item.url} label={t('wish.showInShop')} /> : <Missing>{t('wish.noLink')}</Missing>}
          </InfoLine>

          {/* The second link the owner added once the main one was locked by a reservation */}
          {item.altUrl && (
            <InfoLine icon={LinkIcon}>
              <ShopLink url={item.altUrl} label={t('common.altLink')} />
            </InfoLine>
          )}

          <InfoLine icon={CalendarDaysIcon}>
            <span className='text-muted'>
              <Trans
                i18nKey='wish.added'
                values={{ date: formatDate(item.createdAt) }}
                components={{ date: <time dateTime={item.createdAt} /> }}
              />
            </span>
          </InfoLine>
        </div>

        {/* The note in its own box, right under the info (not pushed down with the buttons when the photo is tall) */}
        <div className='flex items-start gap-2.5 rounded-control border border-border bg-surface-2 px-4 py-3 text-sm sm:text-base funny:border-2'>
          <ChatBubbleBottomCenterTextIcon className='mt-0.5 size-4.5 shrink-0 text-accent/70 burgundy:text-gold/70' aria-hidden='true' />
          {item.note
            ? <p className='min-w-0 whitespace-pre-line break-words text-text'>{item.note}</p>
            : <Missing>{t('wish.noNote')}</Missing>}
        </div>

        {/* Only the actions sit at the bottom of the column */}
        {actions && <div className='mt-auto pt-2'>{actions}</div>}
      </div>
    </div>
  )
}

/** One link: "Show in shop ↗ · shop.com" (the site name in muted text, same size) */
function ShopLink({ url, label }: { url: string, label: string }) {
  return (
    <a href={url} target='_blank' rel='noreferrer noopener' className='group/link flex min-w-0 items-center gap-1.5'>
      <span className='font-medium whitespace-nowrap text-accent underline-offset-4 group-hover/link:underline burgundy:text-gold'>{label}</span>
      <ArrowUpRightIcon className='size-3.5 shrink-0 text-accent burgundy:text-gold' aria-hidden='true' />
      <span className='text-muted' aria-hidden='true'>·</span>
      <span className='truncate text-muted'>{hostname(url)}</span>
    </a>
  )
}

/** Plain text, not a box: the note above is the only boxed field */
function LockedNotice({ children }: { children: ReactNode }) {
  return (
    <div className='flex items-start gap-2 text-sm text-muted'>
      <LockClosedIcon className='mt-0.5 size-4 shrink-0 text-accent burgundy:text-gold' aria-hidden='true' />
      <p>{children}</p>
    </div>
  )
}

function OwnerActions({ item, onEdit, onDelete }: { item: Item, onEdit: () => void, onDelete: () => void }) {
  const { t } = useTranslation()
  return (
    // Always stacked, full width, in every theme (user's choice: side by side only fit some fonts)
    <div className='flex flex-col gap-2'>
      {item.isReserved && (
        <div className='pb-1'>
          <LockedNotice>{t('wish.reservedByFriend')}</LockedNotice>
        </div>
      )}
      <Button onClick={onEdit} className='w-full whitespace-nowrap'>
        <PencilSquareIcon className='size-4' aria-hidden='true' />
        {t('wish.edit')}
      </Button>
      <Button variant='secondary' onClick={onDelete} className='w-full whitespace-nowrap text-danger burgundy:text-danger'>
        <TrashIcon className='size-4' aria-hidden='true' />
        {t('wish.remove')}
      </Button>
    </div>
  )
}

function GuestActions({ item, ownList, onReserve }: { item: Item, ownList: boolean, onReserve: () => void }) {
  const { t } = useTranslation()
  if (ownList) {
    return <LockedNotice>{t('wish.ownWish')}</LockedNotice>
  }
  if (item.isReserved) {
    return <LockedNotice>{t('wish.taken')}</LockedNotice>
  }
  return (
    <Button onClick={onReserve} className='w-full whitespace-nowrap'>
      <GiftIcon className='size-4' aria-hidden='true' />
      {t('wish.reserve')}
    </Button>
  )
}

/** One line of the details: a small theme-coloured icon, then the value (no label) */
/**
 * One line of the details: theme-coloured icon + value, no label. All small lines share one size, weight and
 * icon column (all icons 18px in a fixed-width slot so the texts line up); `large` is the price line (bigger text only).
 */
function InfoLine({ icon: Icon, large = false, children }: { icon: typeof GiftIcon, large?: boolean, children: ReactNode }) {
  return (
    <div className={`flex min-w-0 items-center gap-2.5 text-text ${large ? 'text-xl sm:text-2xl' : 'text-sm sm:text-[15px]'}`}>
      <span className='flex w-5 shrink-0 justify-center' aria-hidden='true'>
        <Icon className='size-4.5 shrink-0 text-accent/70 burgundy:text-gold/70' />
      </span>
      <div className='flex min-w-0'>{children}</div>
    </div>
  )
}

function Missing({ children }: { children: ReactNode }) {
  return <span className='text-muted italic'>{children}</span>
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
}

/** Texts: remove.<key> / remove.<key>Text in src/lang */
const REASONS: { value: RemoveReason, icon: typeof GiftIcon, key: 'gifted' | 'changedMind' }[] = [
  { value: 'gifted', icon: GiftIcon, key: 'gifted' },
  { value: 'changed_mind', icon: HeartIcon, key: 'changedMind' },
]

function ConfirmDelete({ item, onBack, onClose, onDeleted, onStale }: {
  item: Item
  onBack: () => void
  onClose: () => void
  onDeleted?: (id: string) => void
  onStale?: () => void
}) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A reserved wish needs a reason: a friend may already be buying it
  const [reason, setReason] = useState<RemoveReason | null>(null)
  const needsReason = item.isReserved

  async function remove() {
    setDeleting(true)
    setError(null)
    try {
      await itemsApi.remove(item.id, needsReason ? reason ?? undefined : undefined)
      onDeleted?.(item.id)
      onClose()
    } catch (err) {
      setDeleting(false)
      setError(errorText(err))
      // Reserved meanwhile (409) or already gone (404): the list is out of date
      if (err instanceof ApiError && (err.status === 409 || err.status === 404)) onStale?.()
    }
  }

  return (
    <Modal title={t('remove.title')} onClose={onClose}>
      <div className='flex flex-col gap-4'>
        {error && <FormAlert>{error}</FormAlert>}
        {needsReason
          ? (
              <>
                <p className='text-sm text-text sm:text-base'>
                  <Trans
                    i18nKey='remove.reservedQuestion'
                    values={{ title: item.title }}
                    components={{ title: <span className='font-semibold break-words' /> }}
                  />
                </p>
                <div role='radiogroup' aria-label={t('remove.why')} className='flex flex-col gap-2'>
                  {REASONS.map(({ value, icon: Icon, key }) => {
                    const active = reason === value
                    return (
                      <button
                        key={value}
                        type='button'
                        role='radio'
                        aria-checked={active}
                        onClick={() => setReason(value)}
                        className={`flex cursor-pointer items-start gap-3 rounded-control border px-4 py-3 text-left transition-colors funny:border-2 ${
                          active
                            ? 'border-accent bg-accent/10 burgundy:border-gold burgundy:bg-gold/10'
                            : 'border-border bg-surface hover:bg-surface-2'
                        }`}
                      >
                        <Icon className={`mt-0.5 size-5 shrink-0 ${active ? 'text-accent burgundy:text-gold' : 'text-muted'}`} aria-hidden='true' />
                        <span className='flex min-w-0 flex-col gap-0.5'>
                          <span className='text-sm font-semibold text-text sm:text-base'>{t(`remove.${key}`)}</span>
                          <span className='text-sm text-muted'>{t(`remove.${key}Text`)}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </>
            )
          : (
              <p className='text-sm text-text sm:text-base'>
                <Trans
                  i18nKey='remove.confirm'
                  values={{ title: item.title }}
                  components={{ title: <span className='font-semibold break-words' /> }}
                />
              </p>
            )}
        <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
          <Button type='button' variant='secondary' onClick={onBack}>{t('common.cancel')}</Button>
          <Button
            type='button'
            // A gift isn't a loss: archiving looks like a normal action
            variant={reason === 'gifted' ? 'primary' : 'danger'}
            loading={deleting}
            disabled={needsReason && !reason}
            onClick={() => void remove()}
          >
            {reason === 'gifted' ? t('remove.archive') : t('remove.remove')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
