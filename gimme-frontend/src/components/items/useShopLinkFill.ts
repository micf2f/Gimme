import { useEffect, useRef, useState } from 'react'
import { itemsApi, type LinkPreview } from '../../api/items.ts'

/** How long after the last change of the Link field we look at the page (a paste = one change) */
const DELAY_MS = 500

export type ShopLinkStatus = 'idle' | 'loading' | 'filled' | 'nothing'

function isWebUrl(value: string) {
  try {
    const { protocol, hostname } = new URL(value)
    return (protocol === 'http:' || protocol === 'https:') && hostname.includes('.')
  } catch {
    return false
  }
}

/**
 * Watches the wish's shop link: when a new one is pasted or typed, asks the server what the page says
 * (photo, name, price) and hands it to `apply`, which fills only what's still empty. `apply` says whether it
 * filled anything. The link the form opened with (editing) is never looked up.
 */
export function useShopLinkFill(url: string, initialUrl: string, apply: (preview: LinkPreview) => boolean) {
  // Which link the status is about: once the field shows another link, the note goes away
  const [state, setState] = useState<{ link: string, status: ShopLinkStatus }>({ link: '', status: 'idle' })
  const lastLookedUp = useRef(initialUrl.trim())
  const latestApply = useRef(apply)
  useEffect(() => {
    latestApply.current = apply
  })

  useEffect(() => {
    const link = url.trim()
    if (!isWebUrl(link) || link === lastLookedUp.current) return

    // A newer link (or closing the form) makes this lookup's answer stale
    let current = true
    const timer = window.setTimeout(() => {
      lastLookedUp.current = link
      setState({ link, status: 'loading' })
      itemsApi.linkPreview(link)
        .then((preview) => {
          if (!current) return
          const found = Boolean(preview.imageUrl || preview.title || preview.price)
          const filled = latestApply.current(preview)
          // Found something but every field was already filled: nothing to say
          setState({ link, status: filled ? 'filled' : found ? 'idle' : 'nothing' })
        })
        // Too many lookups, offline...: the form simply works as before
        .catch(() => {
          if (current) setState({ link, status: 'idle' })
        })
    }, DELAY_MS)

    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [url])

  return state.link === url.trim() ? state.status : 'idle'
}
