import { useId, type ComponentProps } from 'react'
import Field, { type FieldProps } from './Field.tsx'

/** Multi-line twin of TextField; spread `{...register('field')}` into it */
export default function TextArea({ label, labelNote, errors = [], hint, className = '', rows = 3, ...props }: Omit<ComponentProps<'textarea'>, 'id'> & FieldProps) {
  const id = useId()
  const hasError = errors.length > 0

  return (
    <Field id={id} label={label} labelNote={labelNote} errors={errors} hint={hint} className={className}>
      {describedBy => (
        <textarea
          id={id}
          rows={rows}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={`w-full resize-y rounded-control border bg-surface px-4 py-2.5 text-text transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-accent/30 funny:border-2 ${
            hasError ? 'border-danger' : 'border-border'
          }`}
          {...props}
        />
      )}
    </Field>
  )
}
