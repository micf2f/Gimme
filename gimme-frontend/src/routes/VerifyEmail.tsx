import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { BellAlertIcon, EnvelopeIcon, ExclamationTriangleIcon } from '@heroicons/react/24/solid'
import { authApi } from '../api/auth.ts'
import { useAuth } from '../auth/authContext.ts'
import { errorText } from '../i18n/messages.ts'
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
  const { t } = useTranslation()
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
        if (!cancelled) setState({ status: 'error', message: errorText(error) })
      })
    return () => {
      cancelled = true
    }
  }, [token, reloadUser])

  const next = authStatus === 'authenticated'
    ? <ButtonLink to='/wishlist' className='w-full'>{t('common.openMyWishlist')}</ButtonLink>
    : <ButtonLink to='/login' className='w-full'>{t('common.logIn')}</ButtonLink>

  if (!token) {
    return (
      <AuthCard title={t('common.linkIncomplete')} icon={ExclamationTriangleIcon} subtitle={t('common.linkIncompleteText')}>
        <ButtonLink to='/' variant='secondary' className='w-full'>{t('common.home')}</ButtonLink>
      </AuthCard>
    )
  }

  if (state.status === 'done') {
    return (
      <AuthCard
        title={t('verifyEmail.confirmedTitle')}
        icon={BellAlertIcon}
        subtitle={state.notifyReservations
          ? t('verifyEmail.on')
          : t('verifyEmail.off')}
      >
        {next}
      </AuthCard>
    )
  }

  if (state.status === 'error') {
    return (
      <AuthCard title={t('verifyEmail.failedTitle')} icon={ExclamationTriangleIcon}>
        <div className='flex flex-col gap-4'>
          <FormAlert>{state.message}</FormAlert>
          <p className='text-sm text-muted'>
            {t('verifyEmail.newLink')}
          </p>
          {next}
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title={t('verifyEmail.working')} icon={EnvelopeIcon} subtitle={t('common.justAMoment')}>
      <div className='flex justify-center py-2' role='status' aria-label={t('verifyEmail.working')}>
        <span className='size-8 animate-spin rounded-full border-2 border-border border-t-accent' />
      </div>
    </AuthCard>
  )
}
