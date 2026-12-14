import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowRightStartOnRectangleIcon,
  CheckIcon,
  ChevronDownIcon,
  LanguageIcon,
  PencilSquareIcon,
  ShareIcon,
  TrashIcon,
} from '@heroicons/react/24/solid'
import { shareUrl, wishlistApi } from '../../api/wishlist.ts'
import { useAuth } from '../../auth/authContext.ts'
import { isLanguage, languageIds } from '../../i18n/languages.ts'
import { useAppSettings } from '../../theme/settingsContext.ts'
import { useCopyToClipboard } from '../../utils/useCopyToClipboard.ts'
import { useDismiss } from '../../utils/useDismiss.ts'
import NotificationsToggle from './NotificationsToggle.tsx'

// Form dialogs carry the form libraries: downloaded only when one is opened, not with the header
const DeleteAccountDialog = lazy(() => import('./DeleteAccountDialog.tsx'))
const EditNicknameDialog = lazy(() => import('./EditNicknameDialog.tsx'))

type Dialog = 'nickname' | 'delete' | null

type ItemProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  label: string
  onClick: () => void
  tone?: 'default' | 'danger' | 'success'
  disabled?: boolean
}

const toneClass = {
  default: 'text-text hover:bg-surface-2',
  danger: 'text-danger hover:bg-danger/10',
  success: 'text-accent hover:bg-surface-2',
}

function MenuItem({ icon: Icon, label, onClick, tone = 'default', disabled = false }: ItemProps) {
  return (
    <button
      type='button'
      role='menuitem'
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-wait disabled:opacity-60 ${toneClass[tone]}`}
    >
      <Icon className={`size-4 shrink-0 ${tone === 'default' ? 'text-muted' : ''}`} aria-hidden='true' />
      {label}
    </button>
  )
}

/**
 * Language row: a small dropdown with each language in its own name. Switches right away and saves to the
 * account (the emails and the guests' view of the wishlist follow it).
 */
function LanguageRow() {
  const { t } = useTranslation()
  const { ownLanguage, setLanguage } = useAppSettings()
  const { savePreferences } = useAuth()

  return (
    <label className='flex w-full items-center gap-3 rounded-control px-3 py-2 text-sm text-text'>
      <LanguageIcon className='size-4 shrink-0 text-muted' aria-hidden='true' />
      <span className='flex-1'>{t('account.language')}</span>
      <span className='relative'>
        <select
          value={ownLanguage}
          onChange={(event) => {
            const next = event.target.value
            if (!isLanguage(next)) return
            setLanguage(next)
            savePreferences({ language: next })
          }}
          className='h-8 cursor-pointer appearance-none rounded-control border border-border bg-surface pr-7 pl-2.5 text-sm text-text hover:bg-surface-2 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none funny:border-2'
        >
          {languageIds.map(code => <option key={code} value={code}>{t(`languages.${code}`)}</option>)}
        </select>
        <ChevronDownIcon className='pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted' aria-hidden='true' />
      </span>
    </label>
  )
}

/** Header account button: opens a menu with share link, nickname edit, email notifications, language, log out and delete account */
export default function AccountMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const { feedback, copy } = useCopyToClipboard()

  // Load the share link up front, so copying happens right on click
  const [link, setLink] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    wishlistApi.getMine()
      .then((wishlist) => {
        if (!cancelled) setLink(shareUrl(wishlist))
      })
      .catch(() => {
        // the item just stays disabled
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Close on outside click / Escape (same behaviour as the theme and view menus)
  const closeMenu = useCallback(() => setOpen(false), [])
  useDismiss(open, closeMenu, rootRef)

  const openDialog = (next: Dialog) => {
    setOpen(false)
    setDialog(next)
  }
  const closeDialog = useCallback(() => setDialog(null), [])

  async function onLogout() {
    setLoggingOut(true)
    // After logout the auth state becomes "guest" and the router opens the preview page
    await logout()
  }

  if (!user) return null

  return (
    <div ref={rootRef} className='relative'>
      <button
        type='button'
        aria-haspopup='menu'
        aria-expanded={open}
        aria-label={t('account.menu')}
        title={t('account.account')}
        onClick={() => setOpen(o => !o)}
        className='inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-surface px-3 text-text transition-colors hover:bg-surface-2 sm:h-10 funny:border-2 funny:shadow-card'
      >
        {/* Phones: first letter of the nickname (no room for the full name). Bigger screens: full nickname */}
        <span className='text-base font-semibold text-accent md:hidden burgundy:text-gold' aria-hidden='true'>
          {Array.from(user.nickname)[0]?.toUpperCase()}
        </span>
        <span className='hidden max-w-32 truncate text-sm font-medium md:inline'>{user.nickname}</span>
        <ChevronDownIcon
          className={`hidden size-4 text-muted transition-transform md:block ${open ? 'rotate-180' : ''}`}
          aria-hidden='true'
        />
      </button>

      {open && (
        <div
          role='menu'
          aria-label={t('account.account')}
          className='absolute right-0 z-30 mt-2 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-card border border-border bg-surface p-1.5 shadow-card funny:border-2'
        >
          {/* Who is logged in. Email is read-only: changing it isn't supported by the backend yet */}
          <div className='min-w-0 px-3 pt-2 pb-3'>
            <p className='truncate text-sm font-semibold text-text'>{user.nickname}</p>
            <p className='truncate text-xs text-muted'>{user.email}</p>
          </div>
          <div className='mx-2 mb-1.5 border-t border-border' />

          {/* Copies the guest link; the menu stays open and the label shows the result for a few seconds */}
          <MenuItem
            icon={feedback === 'copied' ? CheckIcon : ShareIcon}
            label={feedback === 'copied' ? t('common.linkCopied') : feedback === 'failed' ? t('common.copyFailed') : t('account.share')}
            tone={feedback === 'copied' ? 'success' : feedback === 'failed' ? 'danger' : 'default'}
            onClick={() => {
              if (link) void copy(link)
            }}
            disabled={!link}
          />
          <MenuItem icon={PencilSquareIcon} label={t('account.editNickname')} onClick={() => openDialog('nickname')} />
          <NotificationsToggle />
          <LanguageRow />

          {/* Leaving: log out, then delete account last */}
          <div className='mx-2 my-1.5 border-t border-border' />
          <MenuItem icon={ArrowRightStartOnRectangleIcon} label={t('account.logOut')} onClick={onLogout} disabled={loggingOut} />
          <MenuItem icon={TrashIcon} label={t('account.deleteAccount')} onClick={() => openDialog('delete')} tone='danger' />
        </div>
      )}

      <Suspense>
        {dialog === 'nickname' && <EditNicknameDialog onClose={closeDialog} />}
        {dialog === 'delete' && <DeleteAccountDialog onClose={closeDialog} />}
      </Suspense>
    </div>
  )
}
