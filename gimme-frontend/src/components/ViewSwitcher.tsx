import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon } from '@heroicons/react/24/solid'
import { useAppSettings } from '../theme/settingsContext.ts'
import { viewIcons, viewIds, type ViewId } from '../theme/themes.ts'
import { useDismiss } from '../utils/useDismiss.ts'

/** Phones: one compact button with the current view's icon that opens a small menu */
function CompactViewSwitcher({ view, setView }: { view: ViewId, setView: (v: ViewId) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)
  const CurrentIcon = viewIcons[view]

  return (
    <div ref={rootRef} className='relative sm:hidden'>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={t('views.current', { view: t(`views.${view}`) })}
        title={t('views.change')}
        onClick={() => setOpen(o => !o)}
        className='inline-flex size-11 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-accent transition-colors hover:bg-surface-2 funny:border-2 funny:shadow-card burgundy:text-gold'
      >
        <CurrentIcon className='size-5' aria-hidden='true' />
      </button>

      {open && (
        <ul
          role='menu'
          aria-label={t('views.choose')}
          className='absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-card border border-border bg-surface p-1.5 shadow-card funny:border-2'
        >
          {viewIds.map((id) => {
            const Icon = viewIcons[id]
            const active = id === view
            return (
              <li key={id} role='none'>
                <button
                  type='button'
                  role='menuitemradio'
                  aria-checked={active}
                  onClick={() => {
                    setView(id)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 ${
                    active ? 'font-semibold text-text' : 'text-muted'
                  }`}
                >
                  <Icon className='size-4 shrink-0' aria-hidden='true' />
                  <span className='flex-1'>{t(`views.${id}`)}</span>
                  <CheckIcon className={`size-4 shrink-0 text-accent burgundy:text-gold ${active ? '' : 'invisible'}`} aria-hidden='true' />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Tablet / desktop: all three views side by side */
function SegmentedViewSwitcher({ view, setView }: { view: ViewId, setView: (v: ViewId) => void }) {
  const { t } = useTranslation()
  return (
    <div
      role='group'
      aria-label={t('views.choose')}
      className='hidden items-center gap-1 rounded-control border border-border bg-surface p-1 sm:flex funny:border-2'
    >
      {viewIds.map((id) => {
        const Icon = viewIcons[id]
        const active = id === view
        return (
          <button
            key={id}
            type='button'
            title={t(`views.${id}`)}
            aria-label={t(`views.${id}`)}
            aria-pressed={active}
            onClick={() => setView(id)}
            className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-control transition-colors ${
              active
                ? 'bg-accent text-accent-contrast neon:shadow-[0_0_12px_rgb(34_211_238/0.6)] burgundy:bg-gold'
                : 'text-muted hover:bg-surface-2 hover:text-text'
            }`}
          >
            <Icon className='size-5' aria-hidden='true' />
          </button>
        )
      })}
    </div>
  )
}

export default function ViewSwitcher() {
  const { view, setView } = useAppSettings()
  return (
    <>
      <CompactViewSwitcher view={view} setView={setView} />
      <SegmentedViewSwitcher view={view} setView={setView} />
    </>
  )
}
