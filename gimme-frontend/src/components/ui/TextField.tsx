import { useId, useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { EyeIcon, EyeSlashIcon, LockClosedIcon } from '@heroicons/react/24/solid'
import Field, { type FieldProps } from './Field.tsx'

type Props = Omit<ComponentProps<'input'>, 'id'> & FieldProps & {
  /** Must be filled in: a "*" after the label (not shown while locked) */
  requiredMark?: boolean
  /** Read-only: same box, grey text, a lock inside (e.g. the name of a reserved wish) */
  locked?: boolean
}

/** Works with React Hook Form: spread `{...register('field')}` into it (ref is passed through in React 19) */
export default function TextField({ label, labelNote, errors = [], hint, requiredMark = false, locked = false, type = 'text', className = '', ...props }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [revealed, setRevealed] = useState(false)
  const isPassword = type === 'password'
  const hasError = errors.length > 0

  return (
    <Field id={id} label={label} labelNote={labelNote} errors={errors} hint={hint} requiredMark={requiredMark} locked={locked} className={className}>
      {describedBy => (
        <div className='relative'>
          <input
            id={id}
            type={isPassword && revealed ? 'text' : type}
            aria-invalid={hasError}
            aria-describedby={describedBy}
            aria-required={requiredMark && !locked ? true : undefined}
            readOnly={locked || props.readOnly}
            // Locked never takes focus (no click, no Tab), so it never looks typeable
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
      )}
    </Field>
  )
}
