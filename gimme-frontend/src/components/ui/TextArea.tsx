import { useId, type ComponentProps } from 'react'

type Props = Omit<ComponentProps<'textarea'>, 'id'> & {
  label: string
  /** Lighter note after the label, e.g. "optional" → "Note (optional)" */
  labelNote?: string
  errors?: string[]
  hint?: string
}

/** Multi-line twin of TextField; spread `{...register('field')}` into it */
export default function TextArea({ label, labelNote, errors = [], hint, className = '', rows = 3, ...props }: Props) {
  const id = useId()
  const hasError = errors.length > 0

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className='text-sm font-medium text-text'>
        {label}
        {labelNote && <span className='font-normal text-muted'>{` (${labelNote})`}</span>}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`w-full resize-y rounded-control border bg-surface px-4 py-2.5 text-text transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-accent/30 funny:border-2 ${
          hasError ? 'border-danger' : 'border-border'
        }`}
        {...props}
      />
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
