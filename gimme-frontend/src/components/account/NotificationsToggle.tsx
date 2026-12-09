import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { BellIcon, EnvelopeIcon, InformationCircleIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../../api/client.ts'
import { useAuth } from '../../auth/authContext.ts'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { errorText } from '../../i18n/messages.ts'

/** "today at 14:05" / "Dec 8, 14:05" (in the language on screen; always a 24-hour clock) */
function formatWhen(iso: string) {
  const at = new Date(iso)
  const locale = currentLocale()
  const time = at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  if (at.toDateString() === new Date().toDateString()) return i18n.t('notifications.todayAt', { time })
  return `${at.toLocaleDateString(locale, { month: 'short', day: 'numeric' })}, ${time}`
}

/**
 * Account menu row: "Email notifications" switch with a short explanation.
 * The first turn-on with an unconfirmed email sends a confirm link: until it's opened the switch shows on,
 * with "check your inbox" and "Send again". After that on / off is instant.
 */
export default function NotificationsToggle() {
  const { t } = useTranslation()
  const { user, setNotifications, reloadUser } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) return null
  const on = user.notifyReservations
  const waiting = on && !user.emailVerified
  // First email + 1 resend a day: after that, say when the next link can be asked for instead of "Send again"
  const nextLinkAt = user.newLinkAvailableAt && new Date(user.newLinkAvailableAt) > new Date() ? user.newLinkAvailableAt : null

  async function change(enabled: boolean) {
    setBusy(true)
    setError(null)
    try {
      await setNotifications(enabled)
    } catch (err) {
      setError(errorText(err))
      // Daily limit reached: reload to learn when a new link can be sent
      if (err instanceof ApiError && err.status === 429) void reloadUser()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='px-1 pb-1'>
      <button
        type='button'
        role='menuitemcheckbox'
        aria-checked={on}
        aria-describedby='notifications-hint'
        disabled={busy}
        onClick={() => void change(!on)}
        className='flex w-full cursor-pointer items-center gap-3 rounded-control px-2 py-2.5 text-left text-sm text-text transition-colors hover:bg-surface-2 disabled:cursor-wait'
      >
        <BellIcon className='size-4 shrink-0 text-muted' aria-hidden='true' />
        <span className='flex-1'>{t('notifications.label')}</span>
        {/* The switch: the theme's own corner style, like every other control */}
        <span
          aria-hidden='true'
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-control border transition-colors ${
            on ? 'border-accent bg-accent burgundy:border-gold burgundy:bg-gold' : 'border-border bg-surface-2'
          } ${busy ? 'opacity-60' : ''}`}
        >
          <span
            className={`absolute size-3.5 rounded-control transition-transform ${
              on ? 'translate-x-[1.125rem] bg-accent-contrast' : 'translate-x-0.5 bg-muted'
            }`}
          />
        </span>
      </button>

      {/* Quiet info box (the "confirm your email" box below is accent-tinted, so the two never look alike) */}
      <div
        id='notifications-hint'
        className='mx-2 mt-0.5 mb-1 flex items-start gap-2 rounded-[min(var(--radius-control),0.75rem)] border border-border bg-surface-2 px-3 py-2 text-xs leading-relaxed text-muted funny:border-2'
      >
        <InformationCircleIcon className='mt-0.5 size-3.5 shrink-0 text-accent/70 burgundy:text-gold/70' aria-hidden='true' />
        <p>{t('notifications.hint')}</p>
      </div>

      {waiting && (
        <div className='mx-2 mt-1.5 mb-1 flex items-start gap-2 rounded-[min(var(--radius-control),0.75rem)] border border-accent/40 bg-accent/10 px-3 py-2 text-xs leading-relaxed text-text' role='status'>
          <EnvelopeIcon className='mt-0.5 size-3.5 shrink-0 text-accent' aria-hidden='true' />
          <div className='min-w-0'>
            <Trans
              i18nKey='notifications.confirmFirst'
              values={{ email: user.email }}
              components={{ email: <span className='font-semibold break-all' /> }}
            />
            {' '}
            {nextLinkAt
              ? t('notifications.checkSpam', { when: formatWhen(nextLinkAt) })
              : (
                  <button
                    type='button'
                    disabled={busy}
                    onClick={() => void change(true)}
                    className='cursor-pointer font-semibold text-accent underline underline-offset-2 disabled:cursor-wait disabled:opacity-60 burgundy:text-gold'
                  >
                    {t('notifications.sendAgain')}
                  </button>
                )}
            {/* The daily limit, so nobody is surprised when "Send again" goes away */}
            {!nextLinkAt && (
              <span className='text-muted'>
                {' '}
                {t('notifications.linksLeft', { count: user.newLinksLeft })}
              </span>
            )}
          </div>
        </div>
      )}

      {error && <p role='alert' className='px-2 pt-1 text-xs text-danger'>{error}</p>}
    </div>
  )
}
