import { useId, useState, type ComponentProps } from 'react'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/solid'

type Props = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  /** Lighter note after the label, e.g. "optional" → "Note (optional)" */
  labelNote?: string
  /** All problems with this field; every one is shown, not just the first */
  errors?: string[]
  hint?: string
}

/** Works with React Hook Form: spread `{...register('field')}` into it (ref is passed through in React 19) */
export default function TextField({ label, labelNote, errors = [], hint, type = 'text', className = '', ...props }: Props) {
  const id = useId()
  const [revealed, setRevealed] = useState(false)
  const isPassword = type === 'password'
  const hasError = errors.length > 0
  const describedBy = hasError ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className='text-sm font-medium text-text'>
        {label}
        {labelNote && <span className='font-normal text-muted'>{` (${labelNote})`}</span>}
      </label>
      <div className='relative'>
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={`h-11 w-full rounded-control border bg-surface px-4 text-text transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-accent/30 funny:border-2 ${
            isPassword ? 'pr-11' : ''
          } ${hasError ? 'border-danger' : 'border-border'}`}
          {...props}
        />
        {isPassword && (
          <button
            type='button'
            onClick={() => setRevealed(r => !r)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            title={revealed ? 'Hide password' : 'Show password'}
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
