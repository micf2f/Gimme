import type { ReactNode } from 'react'
import { useAppSettings } from '../../theme/settingsContext.ts'
import type { Icon } from '../../theme/themes.ts'

type Props = {
  title: string
  /** Icon above the title; defaults to the current theme's icon */
  icon?: Icon
  subtitle?: ReactNode
  children: ReactNode
  /** Links under the card, e.g. "No account? Sign up" */
  footer?: ReactNode
}

/** Centered card shell shared by the login / register / password pages */
export default function AuthCard({ title, icon, subtitle, children, footer }: Props) {
  const { themeDef } = useAppSettings()
  const ThemeIcon = icon ?? themeDef.icons.theme

  return (
    <div className='mx-auto flex w-full max-w-md flex-col gap-5 py-2 sm:py-6'>
      <div className='rounded-card border border-border bg-surface p-5 shadow-card sm:p-8 funny:border-2 mono:border-text/15'>
        <div className='mb-6 flex flex-col items-center gap-2 text-center'>
          <span className='flex size-12 items-center justify-center rounded-control bg-surface-2 text-accent burgundy:text-gold burgundy:ring-1 burgundy:ring-gold/40'>
            <ThemeIcon className='size-6' aria-hidden='true' />
          </span>
          <h1 className='text-2xl leading-tight sm:text-3xl mono:font-normal sky:font-bold cat:font-bold strict:font-semibold neon:font-bold neon:uppercase neon:tracking-wide funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.16em] forest:text-xl burgundy:font-normal burgundy:text-4xl'>
            {title}
          </h1>
          <span className='hidden items-center gap-2 text-gold burgundy:flex' aria-hidden='true'>
            <span className='h-px w-10 bg-gold/50' />
            ✦
            <span className='h-px w-10 bg-gold/50' />
          </span>
          {subtitle && <p className='text-sm text-muted sm:text-[15px]'>{subtitle}</p>}
        </div>
        {children}
      </div>
      {footer && <div className='text-center text-sm text-muted'>{footer}</div>}
    </div>
  )
}
