import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
      {/* The tinted photo slot stands out on the plain card; a photo-less wish gets a bigger theme icon here */}
      <div className='size-16 shrink-0 overflow-hidden rounded-control sm:size-20 [&_svg]:size-7 sm:[&_svg]:size-8'>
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
  const [sentTo, setSentTo] = useState<string | null>(null)

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(reserveSchema),
    defaultValues: { email: readEmail() } satisfies ReserveValues,
  })

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await reservationsApi.request(slug, item.id, email)
      storeEmail(email)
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
            We sent a link to
            {' '}
            <span className='font-semibold break-all text-text'>{sentTo}</span>
            .
          </p>
          <p>Open it to confirm the reservation. It works for 24 hours. Until you confirm, someone else can still reserve this gift.</p>
          <p className='text-xs sm:text-sm'>No email? Check the spam folder.</p>
        </div>
        <Button onClick={onClose} className='w-full'>Done</Button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
      {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
      <WishSummary item={item} />
      {/* How reserving works, in three short points */}
      <ul className='flex flex-col gap-1 text-xs text-muted sm:text-sm'>
        {[
          'We’ll email you a link. The gift is reserved only after you confirm it there, until then someone else can still take it.',
          'You can cancel any time with the link in the email.',
          'Nobody will know it was you, not even the owner.',
        ].map(point => (
          <li key={point} className='flex gap-2'>
            <span className='mt-[0.55em] size-1.5 shrink-0 rounded-full bg-accent/70 burgundy:bg-gold/70' aria-hidden='true' />
            {point}
          </li>
        ))}
      </ul>
      <TextField
        label='Your email'
        type='email'
        autoComplete='email'
        inputMode='email'
        autoFocus
        {...register('email')}
        errors={errorMessages(errors.email)}
      />
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button type='button' variant='secondary' onClick={onBack}>Back</Button>
        <Button type='submit' loading={isSubmitting}>Send confirmation link</Button>
      </div>
    </form>
  )
}
