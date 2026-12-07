import { useCallback, useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react'
import {
  ArrowRightStartOnRectangleIcon,
  CheckIcon,
  ChevronDownIcon,
  PencilSquareIcon,
  ShareIcon,
  TrashIcon,
} from '@heroicons/react/24/solid'
import { shareUrl, wishlistApi } from '../../api/wishlist.ts'
import { useAuth } from '../../auth/authContext.ts'
import { useCopyToClipboard } from '../../utils/useCopyToClipboard.ts'
import { useDismiss } from '../../utils/useDismiss.ts'
import DeleteAccountDialog from './DeleteAccountDialog.tsx'
import EditNicknameDialog from './EditNicknameDialog.tsx'
import NotificationsToggle from './NotificationsToggle.tsx'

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

/** Header account button: opens a menu with share link, nickname edit, email notifications, log out and delete account */
export default function AccountMenu() {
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
        aria-label='Account menu'
        title='Account'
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
          aria-label='Account'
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
            label={feedback === 'copied' ? 'Link copied!' : feedback === 'failed' ? 'Couldn’t copy the link' : 'Share wishlist'}
            tone={feedback === 'copied' ? 'success' : feedback === 'failed' ? 'danger' : 'default'}
            onClick={() => {
              if (link) void copy(link)
            }}
            disabled={!link}
          />
          <MenuItem icon={PencilSquareIcon} label='Edit nickname' onClick={() => openDialog('nickname')} />
          <NotificationsToggle />

          {/* Leaving: log out, then delete account last */}
          <div className='mx-2 my-1.5 border-t border-border' />
          <MenuItem icon={ArrowRightStartOnRectangleIcon} label='Log out' onClick={onLogout} disabled={loggingOut} />
          <MenuItem icon={TrashIcon} label='Delete account' onClick={() => openDialog('delete')} tone='danger' />
        </div>
      )}

      {dialog === 'nickname' && <EditNicknameDialog onClose={closeDialog} />}
      {dialog === 'delete' && <DeleteAccountDialog onClose={closeDialog} />}
    </div>
  )
}
