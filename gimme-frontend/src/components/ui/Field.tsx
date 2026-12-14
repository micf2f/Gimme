import type { ReactNode } from 'react'

export function ErrorList({ id, errors }: { id?: string, errors: string[] }) {
  return (
    <ul id={id} className='flex flex-col gap-0.5 text-sm text-danger'>
      {errors.map(message => <li key={message}>{message}</li>)}
    </ul>
  )
}

export type FieldProps = {
  label: string
  /** Lighter note after the label, e.g. "optional" → "Note (optional)" */
  labelNote?: string
  /** Every problem with the field is shown, not just the first */
  errors?: string[]
  hint?: string
}

/** Label, the control (gets its aria-describedby), then its errors or hint. `id` = the control's id. */
export default function Field({ id, label, labelNote, errors = [], hint, requiredMark = false, locked = false, className = '', children }: FieldProps & {
  id: string
  requiredMark?: boolean
  locked?: boolean
  className?: string
  children: (describedBy: string | undefined) => ReactNode
}) {
  const hasError = errors.length > 0
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className='text-sm font-medium text-text'>
        {label}
        {requiredMark && !locked && <span className='text-danger' aria-hidden='true'> *</span>}
        {labelNote && <span className='font-normal text-muted'>{` (${labelNote})`}</span>}
        {locked && <span className='sr-only'> (locked)</span>}
      </label>
      {children(hasError ? `${id}-error` : hint ? `${id}-hint` : undefined)}
      {hasError
        ? <ErrorList id={`${id}-error`} errors={errors} />
        : hint && <p id={`${id}-hint`} className='text-sm text-muted'>{hint}</p>}
    </div>
  )
}
