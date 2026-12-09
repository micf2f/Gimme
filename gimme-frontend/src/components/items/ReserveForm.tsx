import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Trans, useTranslation } from 'react-i18next'
import { EnvelopeIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../../api/client.ts'
import { formatPrice, type Item } from '../../api/items.ts'
import { reservationsApi } from '../../api/reservations.ts'
import { reserveSchema, type ReserveValues } from '../../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../../forms/formHelpers.ts'
import Button from '../ui/Button.tsx'
import FormAlert from '../ui/FormAlert.tsx'
import TextField from '../ui/TextField.tsx'
import { WishPhoto } from '../WishItem.tsx'
import { wishTitleClass } from './titleStyles.ts'

// The guest's email is remembered on this device only, so reserving a 2nd gift is one click
const EMAIL_KEY = 'gimme:guestEmail'

function readEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? ''
  } catch {
    return ''
  }
}

function storeEmail(email: string) {
  try {
    localStorage.setItem(EMAIL_KEY, email)
  } catch {
    // storage unavailable: the guest just types it again next time
  }
}

// Links this device already sent ("wish id|email" → sent at, ms). The server keeps one link per wish AND email, so the
// form offers "Get a new link" (it replaces the old one) only for the same wish + email, switching as the guest types.
// Forgotten after 24 h, when the link expires.
const SENT_KEY = 'gimme:sentLinks'
const LINK_LIFETIME_MS = 24 * 60 * 60 * 1000

function readSentLinks(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}')
    if (!parsed || typeof parsed !== 'object') return {}
    const now = Date.now()
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, number] =>
      typeof entry[1] === 'number' && now - entry[1] < LINK_LIFETIME_MS))
  } catch {
    return {}
  }
}

/** Same normalising as the server (trim + lowercase), so " Anna@Mail.com" counts as the same email */
const sentKey = (itemId: string, email: string) => `${itemId}|${email.trim().toLowerCase()}`

function storeLinkSent(itemId: string, email: string) {
  try {
    // readSentLinks drops the expired ones, so the list never grows
    localStorage.setItem(SENT_KEY, JSON.stringify({ ...readSentLinks(), [sentKey(itemId, email)]: Date.now() }))
  } catch {
    // storage unavailable: the button just says "Send confirmation link"
  }
}

type Props = {
  slug: string
  item: Item
  onBack: () => void
  onClose: () => void
  /** Reserved / removed meanwhile: reload the list */
  onStale?: () => void
}

/** Guest enters an email → "check your inbox" (the wish is held only after they confirm from the email) */
/** Which gift this is about: a small card with the photo (or the theme placeholder), name and price */
function WishSummary({ item }: { item: Item }) {
  return (
    <div className='flex items-center gap-3 rounded-card border border-border bg-surface p-2.5 shadow-card sm:gap-4 funny:border-2'>
      {/* The tinted photo slot stands out on the plain card (a photo-less wish shows the theme's picture) */}
      <div className='size-16 shrink-0 overflow-hidden rounded-control sm:size-20 [&_.placeholder-art]:w-3/4'>
        <WishPhoto item={item} className='size-full' />
      </div>
      <div className='flex min-w-0 flex-col gap-0.5'>
        <p className={`title-fit line-clamp-2 text-text ${wishTitleClass}`}>{item.title}</p>
        {item.price && <p className='text-sm font-semibold text-text'>{formatPrice(item.price)}</p>}
      </div>
    </div>
  )
}

export default function ReserveForm({ slug, item, onBack, onClose, onStale }: Props) {
  const { t } = useTranslation()
  const [sentTo, setSentTo] = useState<string | null>(null)
  // Read once when the form opens; the button then follows the typed email (see SENT_KEY)
  const [sentLinks] = useState(readSentLinks)

  const { register, handleSubmit, setError, control, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(reserveSchema),
    defaultValues: { email: readEmail() } satisfies ReserveValues,
  })

  const sentBefore = sentKey(item.id, useWatch({ control, name: 'email' })) in sentLinks

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await reservationsApi.request(slug, item.id, email)
      storeEmail(email)
      storeLinkSent(item.id, email)
      setSentTo(email)
    } catch (error) {
      applyServerError(error, setError, ['email'])
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) onStale?.()
    }
  })

  if (sentTo) {
    return (
      <div className='flex flex-col items-center gap-4 text-center'>
        <div className='w-full text-left'><WishSummary item={item} /></div>
        <span className='flex size-12 items-center justify-center rounded-control bg-surface-2 text-accent burgundy:text-gold'>
          <EnvelopeIcon className='size-6' aria-hidden='true' />
        </span>
        <div className='flex flex-col gap-2 text-sm text-muted sm:text-base'>
          <p>
            <Trans
              i18nKey='reserve.sentTo'
              values={{ email: sentTo }}
              components={{ email: <span className='font-semibold break-all text-text' /> }}
            />
          </p>
          <p>{t('reserve.sentText')}</p>
          <p className='text-xs sm:text-sm'>{t('reserve.spam')}</p>
        </div>
        <Button onClick={onClose} className='w-full'>{t('common.done')}</Button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
      {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
      <WishSummary item={item} />
      {/* How reserving works, in three short points */}
      <ul className='flex flex-col gap-1 text-xs text-muted sm:text-sm'>
        {(['confirm', 'cancel', 'anonymous'] as const).map(point => (
          <li key={point} className='flex gap-2'>
            <span className='mt-[0.55em] size-1.5 shrink-0 rounded-full bg-accent/70 burgundy:bg-gold/70' aria-hidden='true' />
            {t(`reserve.points.${point}`)}
          </li>
        ))}
      </ul>
      {sentBefore && (
        <p className='rounded-control bg-surface-2 px-3 py-2 text-xs text-text sm:text-sm'>{t('reserve.alreadySent')}</p>
      )}
      <TextField
        label={t('reserve.yourEmail')}
        type='email'
        autoComplete='email'
        inputMode='email'
        autoFocus
        {...register('email')}
        errors={errorMessages(errors.email)}
      />
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button type='button' variant='secondary' onClick={onBack}>{t('common.back')}</Button>
        <Button type='submit' loading={isSubmitting}>{t(sentBefore ? 'reserve.newLink' : 'reserve.submit')}</Button>
      </div>
    </form>
  )
}
