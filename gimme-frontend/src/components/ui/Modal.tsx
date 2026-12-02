import { useEffect, useId, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/24/solid'

type Props = {
  title: string
  description?: ReactNode
  onClose: () => void
  children: ReactNode
}

/**
 * Centered dialog over a dimmed backdrop. Closes on Escape, backdrop click or the × button.
 * Styled only with theme tokens, so every theme restyles it.
 */
export default function Modal({ title, description, onClose, children }: Props) {
  const titleId = useId()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    // Keep the page behind from scrolling while the dialog is open
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return createPortal(
    <div className='fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center'>
      <div className='absolute inset-0 bg-black/50 backdrop-blur-sm' onClick={onClose} aria-hidden='true' />
      <div
        role='dialog'
        aria-modal='true'
        aria-labelledby={titleId}
        className='relative w-full max-w-md rounded-card border border-border bg-surface p-5 text-text shadow-card sm:p-6 funny:border-2'
      >
        <div className='mb-4 flex items-start justify-between gap-3'>
          <div className='flex flex-col gap-1'>
            <h2 id={titleId} className='font-body text-lg font-semibold'>{title}</h2>
            {description && <p className='text-sm text-muted'>{description}</p>}
          </div>
          <button
            type='button'
            onClick={onClose}
            aria-label='Close'
            className='-mt-1 -mr-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-text'
          >
            <XMarkIcon className='size-5' aria-hidden='true' />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
