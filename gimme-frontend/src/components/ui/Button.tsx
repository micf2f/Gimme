import type { ComponentProps } from 'react'
import { Link, type LinkProps } from 'react-router'

type Variant = 'primary' | 'secondary' | 'danger'

const base
  = 'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control px-5 text-sm font-semibold '
    + 'transition duration-150 disabled:cursor-not-allowed disabled:opacity-60 sm:text-base '
    + 'funny:border-2 funny:border-border funny:shadow-card funny:active:translate-y-0.5 funny:active:shadow-none '
    + 'mono:uppercase mono:tracking-[0.12em] mono:text-xs sm:mono:text-sm '
    + 'forest:uppercase forest:tracking-[0.14em] forest:text-xs sm:forest:text-sm '
    + 'burgundy:tracking-[0.06em]'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-contrast hover:brightness-110 neon:shadow-[0_0_18px_rgb(34_211_238/0.45)] burgundy:bg-gold burgundy:shadow-[0_8px_24px_-10px_rgb(214_178_124/0.6)] burgundy:hover:brightness-105',
  secondary: 'border border-border bg-surface text-text hover:bg-surface-2 funny:bg-surface burgundy:border-gold/45 burgundy:bg-transparent burgundy:text-gold burgundy:hover:bg-gold/10',
  // Destructive actions (delete account). text-bg keeps contrast: white on red in light themes, dark on light red in dark ones
  danger: 'bg-danger text-bg hover:brightness-110',
}

function buttonClass(variant: Variant = 'primary', className = '') {
  return `${base} ${variants[variant]} ${className}`
}

type ButtonProps = ComponentProps<'button'> & { variant?: Variant, loading?: boolean }

export default function Button({ variant = 'primary', loading = false, className = '', children, disabled, ...props }: ButtonProps) {
  return (
    <button className={buttonClass(variant, className)} disabled={disabled || loading} {...props}>
      {loading && <span className='size-4 animate-spin rounded-full border-2 border-current border-t-transparent' aria-hidden='true' />}
      {children}
    </button>
  )
}

/** Router link styled as a button */
export function ButtonLink({ variant = 'primary', className = '', ...props }: LinkProps & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />
}
