/**
 * Thin fetch wrapper for the Gimme API.
 * - Always sends cookies (auth lives in httpOnly cookies set by the backend).
 * - On 401 from a protected endpoint, silently calls /user/refresh once and retries.
 * - Throws ApiError with the backend's error code and its text in the current language, plus per-field
 *   validation errors (also translated: the backend sends codes).
 */

import i18n from '../i18n/index.ts'
import { apiErrorText } from '../i18n/messages.ts'

// Same address as the app: in production the backend serves both, in development Vite forwards /api to it
export const API_URL = import.meta.env.VITE_API_URL ?? '/api'

export type FieldErrors = Record<string, string[] | undefined>

export class ApiError extends Error {
  readonly status: number
  /** The backend's error code, e.g. "wishLimit" (see errors.* in src/lang); "network" when offline */
  readonly code: string
  readonly fieldErrors: FieldErrors

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}, code = '') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** Plain values are sent as JSON; FormData as multipart (the browser sets the boundary header) */
  body?: unknown
  /** Protected endpoint: on 401 try to refresh the session once, then retry. */
  auth?: boolean
}

/** Called when the session can't be refreshed, so the app can switch to "logged out". */
let onSessionExpired: (() => void) | null = null

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler
}

async function send(path: string, { method = 'GET', body }: RequestOptions): Promise<Response> {
  const isJson = body !== undefined && !(body instanceof FormData)
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
      body: isJson ? JSON.stringify(body) : (body as FormData | undefined),
    })
  } catch {
    throw new ApiError(0, i18n.t('errors.network'), {}, 'network')
  }
}

/**
 * The backend rotates refresh tokens (each works once), so two parallel refreshes would make
 * one of them fail and log the user out. Two layers prevent that:
 * - inside this tab: callers share one in-flight refresh (`refreshing`)
 * - across tabs: a Web Lock makes tabs take turns; a tab that gets the lock right after another
 *   tab refreshed skips its own call, since the cookies (shared by all tabs) are already new
 */
let refreshing: Promise<boolean> | null = null

const REFRESH_LOCK = 'gimme:refresh'
const REFRESHED_AT_KEY = 'gimme:refreshedAt'
const RECENT_REFRESH_MS = 10_000

function readRefreshedAt(): number {
  try {
    return Number(localStorage.getItem(REFRESHED_AT_KEY)) || 0
  } catch {
    return 0
  }
}

function markRefreshed() {
  try {
    localStorage.setItem(REFRESHED_AT_KEY, String(Date.now()))
  } catch {
    // storage unavailable: other tabs just won't know, worst case they refresh themselves
  }
}

async function doRefresh(): Promise<boolean> {
  if (Date.now() - readRefreshedAt() < RECENT_REFRESH_MS) {
    return true
  }
  try {
    const ok = (await send('/user/refresh', { method: 'POST' })).ok
    if (ok) markRefreshed()
    return ok
  } catch {
    return false
  }
}

export function refreshSession(): Promise<boolean> {
  refreshing ??= (navigator.locks ? navigator.locks.request(REFRESH_LOCK, doRefresh) : doRefresh())
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function toApiError(res: Response): Promise<ApiError> {
  const payload = await res.json().catch(() => ({})) as {
    code?: string
    message?: string
    params?: Record<string, unknown>
    errors?: Record<string, string[] | undefined>
  }
  // Field errors arrive as codes ("nicknameTooShort"); unknown ones show as "Check this field"
  const fieldErrors: FieldErrors = {}
  for (const [field, codes] of Object.entries(payload.errors ?? {})) {
    fieldErrors[field] = codes?.map(code => apiErrorText(code, undefined, i18n.t('errors.invalidField')))
  }
  return new ApiError(res.status, apiErrorText(payload.code, payload.params, payload.message), fieldErrors, payload.code)
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let res = await send(path, options)

  if (res.status === 401 && options.auth) {
    if (await refreshSession()) {
      res = await send(path, options)
    }
    if (res.status === 401) {
      onSessionExpired?.()
    }
  }

  if (!res.ok) {
    throw await toApiError(res)
  }

  const payload = await res.json().catch(() => ({}))
  return (payload.data ?? payload) as T
}
