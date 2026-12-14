import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { errorText } from '../i18n/messages.ts'

export const useLinkToken = () => useSearchParams()[0].get('token') ?? ''

/** Email links work once, and StrictMode runs effects twice in development: both runs share one request */
export function oncePerToken<T>(request: (token: string) => Promise<T>) {
  const pending = new Map<string, Promise<T>>()
  return (token: string) => {
    if (!pending.has(token)) pending.set(token, request(token))
    return pending.get(token)!
  }
}

export type LinkState<T> =
  | { status: 'working' }
  | { status: 'done', result: T }
  | { status: 'error', message: string }

/** Sends the link's token as the page opens (nothing without a token). `request` must be stable. */
export function useTokenRequest<T>(token: string, request: (token: string) => Promise<T>) {
  const [state, setState] = useState<LinkState<T>>({ status: 'working' })
  useEffect(() => {
    if (!token) return
    let cancelled = false
    request(token)
      .then((result) => {
        if (!cancelled) setState({ status: 'done', result })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: errorText(error) })
      })
    return () => {
      cancelled = true
    }
  }, [token, request])
  return state
}
