import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { CheckCircleIcon, GiftIcon } from '@heroicons/react/24/solid'
import { reservationsApi, type ReservationResult } from '../api/reservations.ts'
import { LinkFailed, LinkIncomplete, LinkWorking } from '../components/LinkCards.tsx'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button, { ButtonLink } from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { errorText } from '../i18n/messages.ts'
import { useOwnerLook } from '../theme/settingsContext.ts'
import { oncePerToken, useLinkToken, useTokenRequest, type LinkState } from '../utils/emailLinks.ts'

const confirmOnce = oncePerToken(reservationsApi.confirm)

const boldTitle = { title: <span className='font-semibold text-text' /> }

/** In the wishlist's theme and language, like the email the guest came from; the device's until it's known */
const useListLook = (result: ReservationResult | null) => useOwnerLook(result?.theme ?? null, result?.language ?? null)

/** A result card: the wish's name in bold, then "Open <owner>'s wishlist" */
function ResultCard({ title, icon, textKey, result }: { title: string, icon: typeof GiftIcon, textKey: string, result: ReservationResult }) {
  const { t } = useTranslation()
  return (
    <AuthCard
      title={title}
      icon={icon}
      subtitle={<Trans i18nKey={textKey} values={{ title: result.itemTitle, nickname: result.ownerNickname }} components={boldTitle} />}
    >
      <ButtonLink to={`/share/${result.shareSlug}`} className='w-full'>
        {t('reservationLink.openList', { nickname: result.ownerNickname })}
      </ButtonLink>
    </AuthCard>
  )
}

/**
 * From the "Confirm your reservation" email. Confirms right away: the guest already chose to reserve
 * (the backend wants a POST, because mail scanners open links on their own).
 */
export function ConfirmReservation() {
  const { t } = useTranslation()
  const token = useLinkToken()
  const state = useTokenRequest(token, confirmOnce)
  useListLook(state.status === 'done' ? state.result : null)

  if (!token) return <LinkIncomplete />
  if (state.status === 'done') {
    return <ResultCard title={t('reservationLink.reservedTitle')} icon={CheckCircleIcon} textKey='reservationLink.reservedText' result={state.result} />
  }
  if (state.status === 'error') return <LinkFailed title={t('reservationLink.failedTitle')} message={state.message} />
  return <LinkWorking title={t('reservationLink.working')} icon={GiftIcon} />
}

/** From the "Reserved for you" email. Needs a click: a mail scanner opening the link must never cancel. */
export function CancelReservation() {
  const { t } = useTranslation()
  const token = useLinkToken()
  // Read-only: which wish it is, so the page shows it in its list's look before the click
  const info = useTokenRequest(token, reservationsApi.cancelInfo)
  const [state, setState] = useState<LinkState<ReservationResult> | null>(null)
  const infoResult = info.status === 'done' ? info.result : null
  useListLook(state?.status === 'done' ? state.result : infoResult)

  if (!token) return <LinkIncomplete />

  async function cancel() {
    setState({ status: 'working' })
    try {
      setState({ status: 'done', result: await reservationsApi.cancel(token) })
    } catch (error) {
      setState({ status: 'error', message: errorText(error) })
    }
  }

  if (state?.status === 'done') {
    return <ResultCard title={t('reservationLink.cancelledTitle')} icon={CheckCircleIcon} textKey='reservationLink.cancelledText' result={state.result} />
  }
  // The owner already got this gift: nothing to cancel, a nice note instead
  if (infoResult?.gifted) {
    return <ResultCard title={t('reservationLink.giftedTitle')} icon={GiftIcon} textKey='reservationLink.giftedText' result={infoResult} />
  }
  // Already cancelled (or a broken link): said at once instead of a button that can't work
  if (info.status === 'error') return <LinkFailed title={t('reservationLink.nothingTitle')} message={info.message} />

  return (
    <AuthCard
      title={t('reservationLink.cancelTitle')}
      icon={GiftIcon}
      subtitle={(
        <>
          {infoResult && (
            <>
              <Trans
                i18nKey='reservationLink.cancelWish'
                values={{ title: infoResult.itemTitle, nickname: infoResult.ownerNickname }}
                components={boldTitle}
              />
              {' '}
            </>
          )}
          {t('reservationLink.cancelText')}
        </>
      )}
    >
      <div className='flex flex-col gap-4'>
        {state?.status === 'error' && <FormAlert>{state.message}</FormAlert>}
        <Button variant='danger' loading={state?.status === 'working'} onClick={() => void cancel()} className='w-full'>
          {t('reservationLink.cancelButton')}
        </Button>
      </div>
    </AuthCard>
  )
}
