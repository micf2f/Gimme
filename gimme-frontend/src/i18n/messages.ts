import i18n from './index.ts'

/**
 * Form error messages are made when the zod schemas load, long before anyone picks a language, so the schemas
 * hold translation KEYS ("errors.titleRequired") and they're translated when shown (formHelpers.errorMessages),
 * so they also switch language live. Values go along after a "|" as JSON.
 */
export const messageKey = (key: string, params?: Record<string, string | number>) =>
  params ? `${key}|${JSON.stringify(params)}` : key

/** A key from messageKey → text in the current language. Anything else (already a text) comes back as it is. */
export function translateMessage(message: string): string {
  const split = message.indexOf('|')
  const key = split === -1 ? message : message.slice(0, split)
  if (!i18n.exists(key)) return message
  let params: Record<string, unknown> = {}
  if (split !== -1) {
    try {
      params = JSON.parse(message.slice(split + 1)) as Record<string, unknown>
    } catch {
      // broken params: translate without them
    }
  }
  return i18n.t(key, params)
}

/**
 * The text for a backend error code (`errors.<code>` in the language files). Unknown codes fall back to the
 * server's English message, then to "Something went wrong".
 */
export function apiErrorText(code: string | undefined, params: Record<string, unknown> | undefined, fallback?: string): string {
  if (code && i18n.exists(`errors.${code}`)) return i18n.t(`errors.${code}`, params ?? {})
  return fallback ?? i18n.t('errors.unknown')
}

/** Message of any caught error, for places that show `error.message` */
export const errorText = (error: unknown) => error instanceof Error ? error.message : i18n.t('errors.unknown')
