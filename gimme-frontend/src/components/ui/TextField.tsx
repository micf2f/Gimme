import { useId, useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { EyeIcon, EyeSlashIcon, LockClosedIcon } from '@heroicons/react/24/solid'

type Props = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  /** Lighter note after the label, e.g. "optional" → "Note (optional)" */
  labelNote?: string
  /** All problems with this field; every one is shown, not just the first */
  errors?: string[]
  hint?: string
  /** Must be filled in: a "*" after the label (not shown while locked) */
  requiredMark?: boolean
  /** Read-only: same box as other inputs, grey text, a lock inside on the right (e.g. the name of a reserved wish) */
  locked?: boolean
}

/** Works with React Hook Form: spread `{...register('field')}` into it (ref is passed through in React 19) */
export default function TextField({ label, labelNote, errors = [], hint, requiredMark = false, locked = false, type = 'text', className = '', ...props }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [revealed, setRevealed] = useState(false)
  const isPassword = type === 'password'
  const hasError = errors.length > 0
  const describedBy = hasError ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className='text-sm font-medium text-text'>
        {label}
        {requiredMark && !locked && <span className='text-danger' aria-hidden='true'> *</span>}
        {labelNote && <span className='font-normal text-muted'>{` (${labelNote})`}</span>}
        {locked && <span className='sr-only'> (locked)</span>}
      </label>
      <div className='relative'>
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          aria-required={requiredMark && !locked ? true : undefined}
          readOnly={locked || props.readOnly}
          // Locked: never takes focus (no click, no Tab), so no cursor and no focus border: it never looks typeable
          tabIndex={locked ? -1 : props.tabIndex}
          className={`h-11 w-full rounded-control border bg-surface px-4 transition-colors placeholder:text-muted/70 focus:outline-none focus-visible:outline-none funny:border-2 ${
            isPassword || locked ? 'pr-11' : ''
          } ${hasError ? 'border-danger' : 'border-border'} ${
            locked
              ? 'cursor-not-allowed text-muted caret-transparent select-none'
              : 'text-text focus:border-accent focus:ring-2 focus:ring-accent/30'
          }`}
          {...props}
          onMouseDown={locked ? event => event.preventDefault() : props.onMouseDown}
        />
        {locked && (
          <LockClosedIcon className='pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-accent/70 burgundy:text-gold/70' aria-hidden='true' />
        )}
        {isPassword && (
          <button
            type='button'
            onClick={() => setRevealed(r => !r)}
            aria-label={revealed ? t('common.hidePassword') : t('common.showPassword')}
            title={revealed ? t('common.hidePassword') : t('common.showPassword')}
            className='absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-control text-muted hover:text-text'
          >
            {revealed ? <EyeSlashIcon className='size-5' aria-hidden='true' /> : <EyeIcon className='size-5' aria-hidden='true' />}
          </button>
        )}
      </div>
      {hasError
        ? (
            <ul id={`${id}-error`} className='flex flex-col gap-0.5 text-sm text-danger'>
              {errors.map(message => <li key={message}>{message}</li>)}
            </ul>
          )
        : hint && <p id={`${id}-hint`} className='text-sm text-muted'>{hint}</p>}
    </div>
  )
}
