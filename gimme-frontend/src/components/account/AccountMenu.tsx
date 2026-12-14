import { lazy, Suspense, useCallback, useState } from 'react'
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
import { shareUrl } from '../../api/wishlist.ts'
import { useAuth } from '../../auth/authContext.ts'
import { isLanguage, languageIds } from '../../i18n/languages.ts'
import { useAppSettings } from '../../theme/settingsContext.ts'
import type { Icon } from '../../theme/themes.ts'
import { useCopyToClipboard } from '../../utils/useCopyToClipboard.ts'
import { useMyWishlist } from '../../utils/useMyWishlist.ts'
import Dropdown, { headerButtonClass } from '../ui/Dropdown.tsx'
import NotificationsToggle from './NotificationsToggle.tsx'

// The form dialogs carry the form libraries: downloaded only when one is opened
const DeleteAccountDialog = lazy(() => import('./DeleteAccountDialog.tsx'))
const EditNicknameDialog = lazy(() => import('./EditNicknameDialog.tsx'))

const toneClass = {
  default: 'text-text hover:bg-surface-2',
  danger: 'text-danger hover:bg-danger/10',
  success: 'text-accent hover:bg-surface-2',
}

function MenuItem({ icon: ItemIcon, label, onClick, tone = 'default', disabled = false }: {
  icon: Icon
  label: string
  onClick: () => void
  tone?: keyof typeof toneClass
  disabled?: boolean
}) {
  return (
    <button
      type='button'
      role='menuitem'
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-wait disabled:opacity-60 ${toneClass[tone]}`}
    >
      <ItemIcon className={`size-4 shrink-0 ${tone === 'default' ? 'text-muted' : ''}`} aria-hidden='true' />
      {label}
    </button>
  )
}

/** Each language in its own name; switches right away and saves to the account (emails and guests follow it) */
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

export default function AccountMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const [dialog, setDialog] = useState<'nickname' | 'delete' | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const { feedback, copy } = useCopyToClipboard()
  // Loaded up front, so copying happens right on click
  const wishlist = useMyWishlist()
  const closeDialog = useCallback(() => setDialog(null), [])

  if (!user) return null

  return (
    <>
      <Dropdown
        buttonClass={`${headerButtonClass} min-w-11 justify-center`}
        label={t('account.menu')}
        title={t('account.account')}
        menuLabel={t('account.account')}
        menuClass='w-72 max-w-[calc(100vw-1.5rem)]'
        button={open => (
          <>
            {/* Phones: the nickname's first letter; bigger screens: the whole nickname */}
            <span className='text-base font-semibold text-accent md:hidden burgundy:text-gold' aria-hidden='true'>
              {Array.from(user.nickname)[0]?.toUpperCase()}
            </span>
            <span className='hidden max-w-32 truncate text-sm font-medium md:inline'>{user.nickname}</span>
            <ChevronDownIcon className={`hidden size-4 text-muted transition-transform md:block ${open ? 'rotate-180' : ''}`} aria-hidden='true' />
          </>
        )}
      >
        {(close) => {
          const openDialog = (next: 'nickname' | 'delete') => {
            close()
            setDialog(next)
          }
          return (
            <>
              <div className='min-w-0 px-3 pt-2 pb-3'>
                <p className='truncate text-sm font-semibold text-text'>{user.nickname}</p>
                <p className='truncate text-xs text-muted'>{user.email}</p>
              </div>
              <div className='mx-2 mb-1.5 border-t border-border' />

              {/* The menu stays open: the label shows the result for a few seconds */}
              <MenuItem
                icon={feedback === 'copied' ? CheckIcon : ShareIcon}
                label={feedback === 'copied' ? t('common.linkCopied') : feedback === 'failed' ? t('common.copyFailed') : t('account.share')}
                tone={feedback === 'copied' ? 'success' : feedback === 'failed' ? 'danger' : 'default'}
                onClick={() => {
                  if (wishlist) void copy(shareUrl(wishlist))
                }}
                disabled={!wishlist}
              />
              <MenuItem icon={PencilSquareIcon} label={t('account.editNickname')} onClick={() => openDialog('nickname')} />
              <NotificationsToggle />
              <LanguageRow />

              <div className='mx-2 my-1.5 border-t border-border' />
              <MenuItem
                icon={ArrowRightStartOnRectangleIcon}
                label={t('account.logOut')}
                onClick={() => {
                  setLoggingOut(true)
                  void logout()
                }}
                disabled={loggingOut}
              />
              <MenuItem icon={TrashIcon} label={t('account.deleteAccount')} onClick={() => openDialog('delete')} tone='danger' />
            </>
          )
        }}
      </Dropdown>

      <Suspense>
        {dialog === 'nickname' && <EditNicknameDialog onClose={closeDialog} />}
        {dialog === 'delete' && <DeleteAccountDialog onClose={closeDialog} />}
      </Suspense>
    </>
  )
}
