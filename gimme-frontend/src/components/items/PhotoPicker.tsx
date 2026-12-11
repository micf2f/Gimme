import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowPathIcon, LinkIcon, PhotoIcon, TrashIcon } from '@heroicons/react/24/solid'
import { ITEM_LIMITS } from '../../api/items.ts'
import type { PhotoState } from './photoState.ts'

type Props = {
  value: PhotoState
  onChange: (value: PhotoState) => void
  /** Client-side problems (wrong type, too big) and photo errors from the server */
  error: string | null
  onError: (message: string | null) => void
  /** The shop page from the Link field is being read: the empty box says it's looking for a photo */
  searching?: boolean
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

function isWebUrl(value: string) {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * One photo per wish, three ways in: choose/drop a file, paste a screenshot (Ctrl/⌘+V anywhere in the dialog),
 * or paste an image link (the server downloads it on save, so shops that block embedding still work).
 */
export default function PhotoPicker({ value, onChange, error, onError, searching = false }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [linkText, setLinkText] = useState('')
  const [linkPreviewFailed, setLinkPreviewFailed] = useState(false)
  const [dragging, setDragging] = useState(false)

  // Free the in-memory preview of a picked/pasted file when it's replaced or the dialog closes
  const preview = value.kind === 'file' ? value.preview : null
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  // Latest callbacks for the document-level paste listener (registered once)
  const latest = useRef({ onChange, onError })
  useEffect(() => {
    latest.current = { onChange, onError }
  })

  function acceptFile(file: Blob | null | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      onError(t('photo.notImage'))
      return
    }
    if (file.size > ITEM_LIMITS.imageBytes) {
      onError(t('photo.tooLarge'))
      return
    }
    onError(null)
    onChange({ kind: 'file', file, preview: URL.createObjectURL(file) })
  }
  const acceptFileRef = useRef(acceptFile)
  useEffect(() => {
    acceptFileRef.current = acceptFile
  })

  // Paste a screenshot anywhere while the form is open. Pasting plain text into a field works as usual.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.items ?? [])]
        .find(item => item.kind === 'file' && item.type.startsWith('image/'))
        ?.getAsFile()
      if (file) {
        event.preventDefault()
        acceptFileRef.current(file)
      }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  function applyLink() {
    const url = linkText.trim()
    if (!isWebUrl(url)) {
      onError(t('photo.badLink'))
      return
    }
    onError(null)
    setLinkPreviewFailed(false)
    setLinkText('')
    onChange({ kind: 'url', url })
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    acceptFile(event.dataTransfer.files[0])
  }

  function remove() {
    onError(null)
    onChange({ kind: 'none' })
  }

  const src = value.kind === 'existing' ? value.src : value.kind === 'file' ? value.preview : value.kind === 'url' ? value.url : null

  return (
    <div className='flex flex-col gap-1.5'>
      <span id={`${id}-label`} className='text-sm font-medium text-text'>
        {t('photo.label')}
        {' '}
        <span className='font-normal text-muted'>{`(${t('common.optional')})`}</span>
      </span>

      <input
        ref={fileInput}
        type='file'
        accept='image/*'
        className='sr-only'
        tabIndex={-1}
        aria-hidden='true'
        onChange={(event) => {
          acceptFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {src
        ? (
            <div className='flex flex-col gap-2'>
              <div className='relative flex h-48 items-center justify-center overflow-hidden rounded-control border border-border bg-surface-2 sm:h-56 funny:border-2'>
                {value.kind === 'url' && linkPreviewFailed
                  ? (
                      <p className='px-6 text-center text-sm text-muted'>
                        {t('photo.noPreview')}
                      </p>
                    )
                  : (
                      <img
                        src={src}
                        alt={t('photo.selected')}
                        className='max-h-full max-w-full object-contain'
                        onError={() => {
                          if (value.kind === 'url') setLinkPreviewFailed(true)
                        }}
                      />
                    )}
              </div>
              {value.kind === 'url' && (
                <p className='truncate text-xs text-muted' title={value.url}>
                  {value.fromShop ? t('photo.fromShop') : t('photo.fromLink', { url: value.url })}
                </p>
              )}
              <div className='flex flex-wrap gap-2'>
                <PickerButton onClick={() => fileInput.current?.click()} icon={ArrowPathIcon}>{t('photo.chooseAnother')}</PickerButton>
                <PickerButton onClick={remove} icon={TrashIcon} danger>{t('photo.remove')}</PickerButton>
              </div>
            </div>
          )
        : (
            <div className='flex flex-col gap-2'>
              <div
                role='group'
                aria-labelledby={`${id}-label`}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={`flex flex-col items-center justify-center gap-2 rounded-control border-2 border-dashed px-4 py-6 text-center transition-colors ${
                  dragging ? 'border-accent bg-accent/10' : 'border-border bg-surface-2/50'
                }`}
              >
                {searching
                  ? <span className='my-1 size-6 animate-spin rounded-full border-2 border-muted border-t-transparent' aria-hidden='true' />
                  : <PhotoIcon className='size-8 text-muted' aria-hidden='true' />}
                {searching && <p className='text-sm text-muted' role='status'>{t('photo.searching')}</p>}
                <button
                  type='button'
                  onClick={() => fileInput.current?.click()}
                  className='cursor-pointer text-sm font-semibold text-accent underline-offset-4 hover:underline burgundy:text-gold'
                >
                  {t('photo.choose')}
                </button>
                <p className='text-xs text-muted'>
                  <span className='hidden sm:inline'>{t('photo.dropOrPaste', { keys: `${isMac ? '⌘' : 'Ctrl'}+V` })}</span>
                  <span className='sm:hidden'>{t('photo.fromGallery')}</span>
                </p>
              </div>

              <div className='flex gap-2'>
                <div className='relative min-w-0 flex-1'>
                  <LinkIcon className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted' aria-hidden='true' />
                  <input
                    type='url'
                    inputMode='url'
                    value={linkText}
                    onChange={event => setLinkText(event.target.value)}
                    onKeyDown={(event) => {
                      // Enter here adds the link instead of submitting the whole form
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        applyLink()
                      }
                    }}
                    placeholder={t('photo.linkPlaceholder')}
                    aria-label={t('photo.linkLabel')}
                    className='h-11 w-full rounded-control border border-border bg-surface pr-3 pl-9 text-sm text-text placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none funny:border-2'
                  />
                </div>
                <button
                  type='button'
                  onClick={applyLink}
                  disabled={!linkText.trim()}
                  className='h-11 shrink-0 cursor-pointer rounded-control border border-border bg-surface px-4 text-sm font-semibold text-text transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 funny:border-2'
                >
                  {t('photo.useLink')}
                </button>
              </div>
              <p className='text-xs text-muted'>
                {t('photo.linkTip')}
              </p>
            </div>
          )}

      {error && <p role='alert' className='text-sm text-danger'>{error}</p>}
    </div>
  )
}

function PickerButton({ onClick, icon: Icon, danger = false, children }: {
  onClick: () => void
  icon: typeof PhotoIcon
  danger?: boolean
  children: string
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-sm font-medium transition-colors hover:bg-surface-2 funny:border-2 ${
        danger ? 'text-danger' : 'text-text'
      }`}
    >
      <Icon className='size-4' aria-hidden='true' />
      {children}
    </button>
  )
}
