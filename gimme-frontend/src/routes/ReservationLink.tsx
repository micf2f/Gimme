import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { CheckCircleIcon, ExclamationTriangleIcon, GiftIcon } from '@heroicons/react/24/solid'
import { reservationsApi, type ReservationResult } from '../api/reservations.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button, { ButtonLink } from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { errorText } from '../i18n/messages.ts'
import { useAppSettings } from '../theme/settingsContext.ts'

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
 * Shows the page in the wishlist's theme and language (like the email the guest came from), never stored;
 * the visitor's own come back on leaving. null = not known yet: the device's stay.
 */
function useListLook(result: ReservationResult | null) {
  const { setThemeOverride, setLanguageOverride } = useAppSettings()
  const theme = result?.theme ?? null
  const language = result?.language ?? null
  useEffect(() => {
    if (!theme) return
    setThemeOverride(theme)
    return () => setThemeOverride(null)
  }, [theme, setThemeOverride])
  useEffect(() => {
    if (!language) return
    setLanguageOverride(language)
    return () => setLanguageOverride(null)
  }, [language, setLanguageOverride])
}

function OpenListLink({ result }: { result: ReservationResult }) {
  const { t } = useTranslation()
  return (
    <ButtonLink to={`/share/${result.shareSlug}`} className='w-full'>
      {t('reservationLink.openList', { nickname: result.ownerNickname })}
    </ButtonLink>
  )
}

function MissingToken() {
  const { t } = useTranslation()
  return (
    <AuthCard title={t('common.linkIncomplete')} icon={ExclamationTriangleIcon} subtitle={t('common.linkIncompleteText')}>
      <ButtonLink to='/' variant='secondary' className='w-full'>{t('common.home')}</ButtonLink>
    </AuthCard>
  )
}

/**
 * /reservations/confirm?token=… from the "Confirm your reservation" email.
 * Confirms right away: the guest already chose to reserve, and the backend needs a POST (not the GET of the
 * link itself) because mail scanners open links on their own.
 */
export function ConfirmReservation() {
  const { t } = useTranslation()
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
        if (!cancelled) setState({ status: 'error', message: errorText(error) })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useListLook(state.status === 'done' ? state.result : null)

  if (!token) return <MissingToken />

  if (state.status === 'done') {
    const { result } = state
    return (
      <AuthCard
        title={t('reservationLink.reservedTitle')}
        icon={CheckCircleIcon}
        subtitle={(
          <Trans
            i18nKey='reservationLink.reservedText'
            values={{ title: result.itemTitle, nickname: result.ownerNickname }}
            components={{ title: <span className='font-semibold text-text' /> }}
          />
        )}
      >
        <OpenListLink result={result} />
      </AuthCard>
    )
  }

  if (state.status === 'error') {
    return (
      <AuthCard title={t('reservationLink.failedTitle')} icon={ExclamationTriangleIcon}>
        <div className='flex flex-col gap-4'>
          <FormAlert>{state.message}</FormAlert>
          <ButtonLink to='/' variant='secondary' className='w-full'>{t('common.home')}</ButtonLink>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard title={t('reservationLink.working')} icon={GiftIcon} subtitle={t('common.justAMoment')}>
      <div className='flex justify-center py-2' role='status' aria-label={t('reservationLink.working')}>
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
  const { t } = useTranslation()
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
        if (!cancelled) setInfoError(errorText(error))
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useListLook(state.status === 'done' ? state.result : info)

  if (!token) return <MissingToken />

  async function cancel() {
    setState({ status: 'working' })
    try {
      setState({ status: 'done', result: await reservationsApi.cancel(token) })
    } catch (error) {
      setState({ status: 'error', message: errorText(error) })
    }
  }

  if (state.status === 'done') {
    const { result } = state
    return (
      <AuthCard
        title={t('reservationLink.cancelledTitle')}
        icon={CheckCircleIcon}
        subtitle={(
          <Trans
            i18nKey='reservationLink.cancelledText'
            values={{ title: result.itemTitle }}
            components={{ title: <span className='font-semibold text-text' /> }}
          />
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
        title={t('reservationLink.giftedTitle')}
        icon={GiftIcon}
        subtitle={(
          <Trans
            i18nKey='reservationLink.giftedText'
            values={{ title: info.itemTitle, nickname: info.ownerNickname }}
            components={{ title: <span className='font-semibold text-text' /> }}
          />
        )}
      >
        <OpenListLink result={info} />
      </AuthCard>
    )
  }

  // Already cancelled (or a broken link): say so right away instead of offering a button that can't work
  if (infoError) {
    return (
      <AuthCard title={t('reservationLink.nothingTitle')} icon={ExclamationTriangleIcon}>
        <div className='flex flex-col gap-4'>
          <FormAlert>{infoError}</FormAlert>
          <ButtonLink to='/' variant='secondary' className='w-full'>{t('common.home')}</ButtonLink>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title={t('reservationLink.cancelTitle')}
      icon={GiftIcon}
      subtitle={(
        <>
          {info && (
            <>
              <Trans
                i18nKey='reservationLink.cancelWish'
                values={{ title: info.itemTitle, nickname: info.ownerNickname }}
                components={{ title: <span className='font-semibold text-text' /> }}
              />
              {' '}
            </>
          )}
          {t('reservationLink.cancelText')}
        </>
      )}
    >
      <div className='flex flex-col gap-4'>
        {state.status === 'error' && <FormAlert>{state.message}</FormAlert>}
        <Button variant='danger' loading={state.status === 'working'} onClick={() => void cancel()} className='w-full'>
          {t('reservationLink.cancelButton')}
        </Button>
      </div>
    </AuthCard>
  )
}
