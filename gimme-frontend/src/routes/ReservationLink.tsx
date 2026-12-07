import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CheckCircleIcon, ExclamationTriangleIcon, GiftIcon } from '@heroicons/react/24/solid'
import { reservationsApi, type ReservationResult } from '../api/reservations.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button, { ButtonLink } from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { useAppSettings } from '../theme/settingsContext.ts'
import type { ThemeId } from '../theme/themes.ts'

type State =
  | { status: 'idle' }
  | { status: 'working' }
  | { status: 'done', result: ReservationResult }
  | { status: 'error', message: string }

/**
 * Links in emails work once. React's StrictMode runs effects twice in development, so both runs share
 * one request per token instead of the second one failing with "already used".
 */
const confirming = new Map<string, Promise<ReservationResult>>()
const confirmOnce = (token: string) => {
  let pending = confirming.get(token)
  if (!pending) {
    pending = reservationsApi.confirm(token)
    confirming.set(token, pending)
  }
  return pending
}

/**
 * Shows the page in the wishlist's theme (like the email the guest came from), never stored;
 * the visitor's own theme comes back on leaving. null = not known yet: the device theme stays.
 */
function useListTheme(theme: ThemeId | null) {
  const { setThemeOverride } = useAppSettings()
  useEffect(() => {
    if (!theme) return
    setThemeOverride(theme)
    return () => setThemeOverride(null)
  }, [theme, setThemeOverride])
}

const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong'

function OpenListLink({ result }: { result: ReservationResult }) {
  return (
    <ButtonLink to={`/share/${result.shareSlug}`} className='w-full'>
      Open
      {' '}
      {result.ownerNickname}
      ’s wishlist
    </ButtonLink>
  )
}

function MissingToken() {
  return (
    <AuthCard title='Link is incomplete' icon={ExclamationTriangleIcon} subtitle='Open the link from the email again. If it still doesn’t work, copy the whole link into the address bar.'>
      <ButtonLink to='/' variant='secondary' className='w-full'>Home</ButtonLink>
    </AuthCard>
  )
}

/**
 * /reservations/confirm?token=… from the "Confirm your reservation" email.
 * Confirms right away: the guest already chose to reserve, and the backend needs a POST (not the GET of the
 * link itself) because mail scanners open links on their own.
 */
export function ConfirmReservation() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [state, setState] = useState<State>({ status: 'working' })

  useEffect(() => {
    if (!token) return
    let cancelled = false
    confirmOnce(token)
      .then((result) => {
        if (!cancelled) setState({ status: 'done', result })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: message(error) })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useListTheme(state.status === 'done' ? state.result.theme : null)

  if (!token) return <MissingToken />

  if (state.status === 'done') {
    const { result } = state
    return (
      <AuthCard
        title='It’s reserved for you!'
        icon={CheckCircleIcon}
        subtitle={(
          <>
            <span className='font-semibold text-text'>{result.itemTitle}</span>
            {` is yours to give. ${result.ownerNickname} will see that it’s taken, but never by whom. We emailed you a link to cancel if you change your mind.`}
          </>
        )}
      >
        <OpenListLink result={result} />
      </AuthCard>
    )
  }

  if (state.status === 'error') {
    return (
      <AuthCard title='Couldn’t reserve' icon={ExclamationTriangleIcon}>
        <div className='flex flex-col gap-4'>
          <FormAlert>{state.message}</FormAlert>
          <ButtonLink to='/' variant='secondary' className='w-full'>Home</ButtonLink>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title='Reserving…' icon={GiftIcon} subtitle='Just a moment'>
      <div className='flex justify-center py-2' role='status' aria-label='Reserving'>
        <span className='size-8 animate-spin rounded-full border-2 border-border border-t-accent' />
      </div>
    </AuthCard>
  )
}

/**
 * /reservations/cancel?token=… from the "Reserved for you" email.
 * Needs a click: a mail scanner opening the link must never cancel a reservation.
 */
export function CancelReservation() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [state, setState] = useState<State>({ status: 'idle' })
  // Which wish the link is for (read-only), so the page shows it in its list's theme before the click
  const [info, setInfo] = useState<ReservationResult | null>(null)
  const [infoError, setInfoError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    reservationsApi.cancelInfo(token)
      .then((result) => {
        if (!cancelled) setInfo(result)
      })
      .catch((error: unknown) => {
        if (!cancelled) setInfoError(message(error))
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useListTheme(state.status === 'done' ? state.result.theme : info?.theme ?? null)

  if (!token) return <MissingToken />

  async function cancel() {
    setState({ status: 'working' })
    try {
      setState({ status: 'done', result: await reservationsApi.cancel(token) })
    } catch (error) {
      setState({ status: 'error', message: message(error) })
    }
  }

  if (state.status === 'done') {
    const { result } = state
    return (
      <AuthCard
        title='Reservation cancelled'
        icon={CheckCircleIcon}
        subtitle={(
          <>
            <span className='font-semibold text-text'>{result.itemTitle}</span>
            {' is free again, so someone else can reserve it.'}
          </>
        )}
      >
        <OpenListLink result={result} />
      </AuthCard>
    )
  }

  // The owner already got this gift (they marked it as gifted): nothing to cancel, and a nice note instead
  if (info?.gifted) {
    return (
      <AuthCard
        title='Already gifted 🎉'
        icon={GiftIcon}
        subtitle={(
          <>
            <span className='font-semibold text-text'>{info.itemTitle}</span>
            {` from ${info.ownerNickname}’s wishlist has already been gifted, so there’s nothing to cancel.`}
          </>
        )}
      >
        <OpenListLink result={info} />
      </AuthCard>
    )
  }

  // Already cancelled (or a broken link): say so right away instead of offering a button that can't work
  if (infoError) {
    return (
      <AuthCard title='Nothing to cancel' icon={ExclamationTriangleIcon}>
        <div className='flex flex-col gap-4'>
          <FormAlert>{infoError}</FormAlert>
          <ButtonLink to='/' variant='secondary' className='w-full'>Home</ButtonLink>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title='Cancel your reservation?'
      icon={GiftIcon}
      subtitle={(
        <>
          {info && (
            <>
              <span className='font-semibold text-text'>{info.itemTitle}</span>
              {` from ${info.ownerNickname}’s wishlist. `}
            </>
          )}
          The gift becomes free again and anyone can reserve it. Changed your mind? Just close this page.
        </>
      )}
    >
      <div className='flex flex-col gap-4'>
        {state.status === 'error' && <FormAlert>{state.message}</FormAlert>}
        <Button variant='danger' loading={state.status === 'working'} onClick={() => void cancel()} className='w-full'>
          Cancel reservation
        </Button>
      </div>
    </AuthCard>
  )
}
