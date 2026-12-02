import type { ReactNode } from 'react'
import { CheckCircleIcon, ExclamationCircleIcon } from '@heroicons/react/24/solid'

type Props = {
  tone?: 'error' | 'success'
  children: ReactNode
}

/** Message box for whole-form errors ("Invalid email or password") and success notes */
export default function FormAlert({ tone = 'error', children }: Props) {
  const Icon = tone === 'error' ? ExclamationCircleIcon : CheckCircleIcon
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-[min(var(--radius-control),0.75rem)] border px-4 py-3 text-sm ${
        tone === 'error' ? 'border-danger/40 bg-danger/10 text-danger' : 'border-accent/40 bg-accent/10 text-text'
      }`}
    >
      <Icon className={`mt-0.5 size-4 shrink-0 ${tone === 'error' ? '' : 'text-accent'}`} aria-hidden='true' />
      <div>{children}</div>
    </div>
  )
}
