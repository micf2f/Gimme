import { useEffect, useId, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { XMarkIcon } from '@heroicons/react/24/solid'

type Props = {
  title: string
  description?: ReactNode
  onClose: () => void
  children: ReactNode
  /** md: small forms; lg: item form; xl: item details (photo + info side by side) */
  size?: 'md' | 'lg' | 'xl'
  /**
   * The content shows its own heading (item details: the name sits in the info column): the dialog title is
   * then only announced to screen readers, and the × floats in the corner instead of taking a row.
   */
  hideTitle?: boolean
}

const widths = { md: 'max-w-md', lg: 'max-w-xl', xl: 'max-w-3xl' }

/**
 * Centered dialog over a dimmed backdrop. Closes on Escape, backdrop click or the × button.
 * Styled only with theme tokens, so every theme restyles it.
 */
export default function Modal({ title, description, onClose, children, size = 'md', hideTitle = false }: Props) {
  const { t } = useTranslation()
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
        className={`relative max-h-[calc(100dvh-2rem)] w-full ${widths[size]} overflow-y-auto overscroll-contain rounded-card border border-border bg-surface p-5 text-text shadow-card sm:p-6 funny:border-2`}
      >
        <div className={hideTitle ? 'absolute top-3 right-3 z-10 sm:top-4 sm:right-4' : 'mb-4 flex items-start justify-between gap-3'}>
          <div className={hideTitle ? 'sr-only' : 'flex flex-col gap-1'}>
            <h2 id={titleId} className='font-body text-lg font-semibold'>{title}</h2>
            {description && <p className='text-sm text-muted'>{description}</p>}
          </div>
          <button
            type='button'
            onClick={onClose}
            aria-label={t('common.close')}
            className={`flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-text ${hideTitle ? 'bg-surface/80' : '-mt-1 -mr-1'}`}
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
