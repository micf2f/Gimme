import { useState } from 'react'
import { BellIcon, EnvelopeIcon } from '@heroicons/react/24/solid'
import { useAuth } from '../../auth/authContext.ts'

const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong'

/**
 * Account menu row: "Email notifications" switch with a short explanation.
 * The first turn-on with an unconfirmed email sends a confirm link: until it's opened the switch shows on,
 * with "check your inbox" and "Send again". After that on / off is instant.
 */
export default function NotificationsToggle() {
  const { user, setNotifications } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resent, setResent] = useState(false)

  if (!user) return null
  const on = user.notifyReservations
  const waiting = on && !user.emailVerified

  async function change(enabled: boolean, resend = false) {
    setBusy(true)
    setError(null)
    setResent(false)
    try {
      await setNotifications(enabled)
      if (resend) setResent(true)
    } catch (err) {
      setError(message(err))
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
        <span className='flex-1'>Email notifications</span>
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

      <p id='notifications-hint' className='px-2 pb-1 text-xs leading-relaxed text-muted'>
        Get an email when someone reserves one of your wishes or cancels a reservation. We never say who.
      </p>

      {waiting && (
        <div className='mx-2 mt-1.5 mb-1 flex items-start gap-2 rounded-[min(var(--radius-control),0.75rem)] border border-accent/40 bg-accent/10 px-3 py-2 text-xs leading-relaxed text-text' role='status'>
          <EnvelopeIcon className='mt-0.5 size-3.5 shrink-0 text-accent' aria-hidden='true' />
          <div className='min-w-0'>
            {resent ? 'Sent! ' : ''}
            Confirm your email first: open the link we sent to
            {' '}
            <span className='font-semibold break-all'>{user.email}</span>
            .
            {' '}
            <button
              type='button'
              disabled={busy}
              onClick={() => void change(true, true)}
              className='cursor-pointer font-semibold text-accent underline underline-offset-2 disabled:cursor-wait disabled:opacity-60 burgundy:text-gold'
            >
              Send again
            </button>
          </div>
        </div>
      )}

      {error && <p role='alert' className='px-2 pt-1 text-xs text-danger'>{error}</p>}
    </div>
  )
}
