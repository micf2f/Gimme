import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { BellAlertIcon, EnvelopeIcon } from '@heroicons/react/24/solid'
import { authApi } from '../api/auth.ts'
import { useAuth } from '../auth/authContext.ts'
import { LinkFailed, LinkIncomplete, LinkWorking } from '../components/LinkCards.tsx'
import AuthCard from '../components/ui/AuthCard.tsx'
import { ButtonLink } from '../components/ui/Button.tsx'
import { oncePerToken, useLinkToken, useTokenRequest } from '../utils/emailLinks.ts'

const verifyOnce = oncePerToken(authApi.verifyEmail)

/** From the "Confirm your email" email (notifications). Confirms on load, logged in or not (any browser). */
export default function VerifyEmail() {
  const { t } = useTranslation()
  const token = useLinkToken()
  const { status: authStatus, reloadUser } = useAuth()
  const state = useTokenRequest(token, verifyOnce)

  // Logged in here: the account menu shows the switch as confirmed right away
  useEffect(() => {
    if (state.status === 'done') void reloadUser()
  }, [state.status, reloadUser])

  const next = authStatus === 'authenticated'
    ? <ButtonLink to='/wishlist' className='w-full'>{t('common.openMyWishlist')}</ButtonLink>
    : <ButtonLink to='/login' className='w-full'>{t('common.logIn')}</ButtonLink>

  if (!token) return <LinkIncomplete />

  if (state.status === 'done') {
    return (
      <AuthCard
        title={t('verifyEmail.confirmedTitle')}
        icon={BellAlertIcon}
        subtitle={state.result.notifyReservations ? t('verifyEmail.on') : t('verifyEmail.off')}
      >
        {next}
      </AuthCard>
    )
  }

  if (state.status === 'error') {
    return (
      <LinkFailed title={t('verifyEmail.failedTitle')} message={state.message}>
        <p className='text-sm text-muted'>{t('verifyEmail.newLink')}</p>
        {next}
      </LinkFailed>
    )
  }

  return <LinkWorking title={t('verifyEmail.working')} icon={EnvelopeIcon} />
}
