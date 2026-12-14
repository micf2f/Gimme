import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CheckIcon } from '@heroicons/react/24/solid'
import type { Icon } from '../../theme/themes.ts'

/** The header's buttons (language, theme, account, log in) */
export const headerButtonClass
  = 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border border-border bg-surface px-3 text-text transition-colors hover:bg-surface-2 sm:h-10 funny:border-2 funny:shadow-card'

type Props = {
  buttonClass: string
  /** The button's content */
  button: (open: boolean) => ReactNode
  label?: string
  title?: string
  menuLabel?: string
  /** Width etc. of the menu */
  menuClass: string
  className?: string
  children: (close: () => void) => ReactNode
}

/** A button with a menu under it; closes on a click outside or Escape */
export default function Dropdown({ buttonClass, button, label, title, menuLabel, menuClass, className = '', children }: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={label}
        title={title}
        onClick={() => setOpen(o => !o)}
        className={buttonClass}
      >
        {button(open)}
      </button>
      {open && (
        <div role='menu' aria-label={menuLabel} className={`absolute right-0 z-30 mt-2 overflow-hidden rounded-card border border-border bg-surface p-1.5 shadow-card funny:border-2 ${menuClass}`}>
          {children(close)}
        </div>
      )}
    </div>
  )
}

/** One choice in a menu, ✓ on the picked one */
export function MenuOption({ active, onSelect, icon: OptionIcon, lang, checkClass = '', children }: {
  active: boolean
  onSelect: () => void
  icon?: Icon
  lang?: string
  checkClass?: string
  children: ReactNode
}) {
  return (
    <button
      type='button'
      role='menuitemradio'
      aria-checked={active}
      lang={lang}
      onClick={onSelect}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 ${
        active ? 'font-semibold text-text' : 'text-muted'
      }`}
    >
      {OptionIcon && <OptionIcon className='size-4 shrink-0' aria-hidden='true' />}
      {children}
      <CheckIcon className={`size-4 shrink-0 text-accent ${checkClass} ${active ? '' : 'invisible'}`} aria-hidden='true' />
    </button>
  )
}
