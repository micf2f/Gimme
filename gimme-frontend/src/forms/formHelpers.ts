import type { FieldError, FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '../api/client.ts'
import i18n from '../i18n/index.ts'
import { translateMessage } from '../i18n/messages.ts'

/**
 * Shared React Hook Form options for every form in the app:
 * - validate everything on submit and report ALL problems at once (every field, every rule)
 * - after the first submit, re-check while typing so fixed errors disappear immediately
 */
export const formOptions = {
  mode: 'onSubmit',
  reValidateMode: 'onChange',
  criteriaMode: 'all',
} as const

/** All messages for one field (criteriaMode 'all' collects them in `types`), in the current language */
export function errorMessages(error: FieldError | undefined): string[] {
  if (!error) return []
  const fromTypes = Object.values(error.types ?? {})
    .flat()
    .filter((message): message is string => typeof message === 'string' && message.length > 0)
  const messages = fromTypes.length ? fromTypes : error.message ? [error.message] : []
  return [...new Set(messages.map(translateMessage))]
}

/**
 * Shows a failed request in the form: backend validation errors go under their fields
 * (all of them), anything else becomes a message above the form (errors.root.server).
 */
export function applyServerError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
) {
  if (error instanceof ApiError) {
    let shownOnField = false
    for (const field of fields) {
      const messages = error.fieldErrors[field]
      if (messages?.length) {
        setError(field, { type: 'server', message: messages[0], types: { server: messages } })
        shownOnField = true
      }
    }
    if (shownOnField) return
  }
  setError('root.server', {
    type: 'server',
    message: error instanceof Error ? error.message : i18n.t('errors.unknown'),
  })
}
