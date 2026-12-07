import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BellAlertIcon, EnvelopeIcon, ExclamationTriangleIcon } from '@heroicons/react/24/solid'
import { authApi } from '../api/auth.ts'
import { useAuth } from '../auth/authContext.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import { ButtonLink } from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'

type State =
  | { status: 'working' }
  | { status: 'done', notifyReservations: boolean }
  | { status: 'error', message: string }

/** The link works once and StrictMode runs effects twice in development: both runs share one request */
const verifying = new Map<string, Promise<{ notifyReservations: boolean }>>()
const verifyOnce = (token: string) => {
  let pending = verifying.get(token)
  if (!pending) {
    pending = authApi.verifyEmail(token)
    verifying.set(token, pending)
  }
  return pending
}

/**
 * /verify-email?token=… from the "Confirm your email" email (sent the first time the owner turns on
 * email notifications). Confirms on load, logged in or not (the link may open in another browser).
 */
export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const { status: authStatus, reloadUser } = useAuth()
  const [state, setState] = useState<State>({ status: 'working' })

  useEffect(() => {
    if (!token) return
    let cancelled = false
    verifyOnce(token)
      .then((result) => {
        if (cancelled) return
        setState({ status: 'done', notifyReservations: result.notifyReservations })
        // Logged in here: the account menu shows the switch as confirmed right away
        void reloadUser()
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: error instanceof Error ? error.message : 'Something went wrong' })
      })
    return () => {
      cancelled = true
    }
  }, [token, reloadUser])

  const next = authStatus === 'authenticated'
    ? <ButtonLink to='/wishlist' className='w-full'>Open my wishlist</ButtonLink>
    : <ButtonLink to='/login' className='w-full'>Log in</ButtonLink>

  if (!token) {
    return (
      <AuthCard title='Link is incomplete' icon={ExclamationTriangleIcon} subtitle='Open the link from the email again. If it still doesn’t work, copy the whole link into the address bar.'>
        <ButtonLink to='/' variant='secondary' className='w-full'>Home</ButtonLink>
      </AuthCard>
    )
  }

  if (state.status === 'done') {
    return (
      <AuthCard
        title='Email confirmed'
        icon={BellAlertIcon}
        subtitle={state.notifyReservations
          ? 'Notifications are on. We’ll email you when someone reserves one of your wishes or cancels a reservation, never saying who.'
          : 'Notifications are off right now. Turn them on any time in your account menu; it’s instant from now on.'}
      >
        {next}
      </AuthCard>
    )
  }

  if (state.status === 'error') {
    return (
      <AuthCard title='Couldn’t confirm your email' icon={ExclamationTriangleIcon}>
        <div className='flex flex-col gap-4'>
          <FormAlert>{state.message}</FormAlert>
          <p className='text-sm text-muted'>
            Need a new link? Turn email notifications off and on again in your account menu, or press “Send again” there.
          </p>
          {next}
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title='Confirming…' icon={EnvelopeIcon} subtitle='Just a moment'>
      <div className='flex justify-center py-2' role='status' aria-label='Confirming'>
        <span className='size-8 animate-spin rounded-full border-2 border-border border-t-accent' />
      </div>
    </AuthCard>
  )
}
