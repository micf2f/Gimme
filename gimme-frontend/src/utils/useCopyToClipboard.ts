import { useCallback, useEffect, useRef, useState } from 'react'

export type CopyFeedback = 'copied' | 'failed' | null

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older browsers / non-secure contexts: fall back to a hidden textarea
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  }
}

/**
 * Copies text and exposes short-lived feedback ('copied' / 'failed') that resets after `resetMs`,
 * e.g. to show "Link copied!" for a few seconds.
 */
export function useCopyToClipboard(resetMs = 2500) {
  const [feedback, setFeedback] = useState<CopyFeedback>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = useCallback(async (text: string) => {
    const ok = await copyText(text)
    setFeedback(ok ? 'copied' : 'failed')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFeedback(null), resetMs)
  }, [resetMs])

  return { feedback, copy }
}
