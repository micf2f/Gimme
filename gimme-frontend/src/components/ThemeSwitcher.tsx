import { useCallback, useRef, useState } from 'react'
import { CheckIcon } from '@heroicons/react/24/solid'
import { useAuth } from '../auth/authContext.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import { themes } from '../theme/themes.ts'
import { useDismiss } from '../utils/useDismiss.ts'

export default function ThemeSwitcher() {
  const { theme, setTheme, themeDef } = useAppSettings()
  const { status, saveTheme } = useAuth()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const ThemeIcon = themeDef.icons.theme

  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)

  return (
    <div ref={rootRef} className='relative'>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label='Change theme'
        title='Change theme'
        onClick={() => setOpen(o => !o)}
        className='inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border border-border bg-surface px-3 text-text transition-colors hover:bg-surface-2 sm:h-10 funny:border-2 funny:shadow-card'
      >
        <ThemeIcon className='size-5 text-accent' aria-hidden='true' />
        <span className='hidden text-sm font-medium md:inline'>{themeDef.label}</span>
      </button>

      {open && (
        <ul
          role='menu'
          className='absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-card border border-border bg-surface p-1.5 shadow-card funny:border-2'
        >
          {themes.map((t) => {
            const Icon = t.icons.theme
            const active = t.id === theme
            return (
              <li key={t.id} role='none'>
                <button
                  type='button'
                  role='menuitemradio'
                  aria-checked={active}
                  onClick={() => {
                    setTheme(t.id)
                    // Logged in: it's the wishlist's theme, guests will see it too
                    if (status === 'authenticated') saveTheme(t.id)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 ${
                    active ? 'font-semibold text-text' : 'text-muted'
                  }`}
                >
                  <Icon className='size-4 shrink-0' aria-hidden='true' />
                  <span className='flex-1'>{t.label}</span>
                  <span className='flex -space-x-1'>
                    {t.swatch.map(c => (
                      <span
                        key={c}
                        className='size-3.5 rounded-full border border-black/15'
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </span>
                  <CheckIcon className={`size-4 shrink-0 text-accent ${active ? '' : 'invisible'}`} aria-hidden='true' />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
