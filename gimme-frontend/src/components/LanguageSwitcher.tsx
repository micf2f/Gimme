import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon, LanguageIcon } from '@heroicons/react/24/solid'
import { languageIds, shortLabels } from '../i18n/languages.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import { useDismiss } from '../utils/useDismiss.ts'

/**
 * Header language picker for logged-out visitors (logged-in users change it in the account menu).
 * Stored on this device only; sign-up starts with it, and logging in switches to the account's language.
 */
export default function LanguageSwitcher() {
  const { t } = useTranslation()
  const { language, setLanguage } = useAppSettings()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, close, rootRef)

  return (
    <div ref={rootRef} className='relative'>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={t('header.changeLanguage')}
        title={t('header.changeLanguage')}
        onClick={() => setOpen(o => !o)}
        className='inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border border-border bg-surface px-3 text-text transition-colors hover:bg-surface-2 sm:h-10 funny:border-2 funny:shadow-card'
      >
        <LanguageIcon className='hidden size-5 text-accent sm:block' aria-hidden='true' />
        <span className='text-sm font-medium'>{shortLabels[language]}</span>
      </button>

      {open && (
        <ul
          role='menu'
          className='absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-card border border-border bg-surface p-1.5 shadow-card funny:border-2'
        >
          {languageIds.map((code) => {
            const active = code === language
            return (
              <li key={code} role='none'>
                <button
                  type='button'
                  role='menuitemradio'
                  aria-checked={active}
                  lang={code}
                  onClick={() => {
                    setLanguage(code)
                    setOpen(false)
                  }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 ${
                    active ? 'font-semibold text-text' : 'text-muted'
                  }`}
                >
                  <span className='flex-1'>{t(`languages.${code}`)}</span>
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
