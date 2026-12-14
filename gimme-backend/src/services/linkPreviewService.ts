import { decodeHtml, NO_META, type PageMeta, readPageMeta } from './pageMeta.js'
import { fetchUrl, isHtml } from './webFetch.js'

// What link previews need is in <head> or near the top
const PAGE_MAX_BYTES = 2 * 1024 * 1024

/**
 * Photo link, product name and price from a shop link, each may be missing. Never fails because of the page
 * (blocked bots, captchas, timeouts, private addresses): the form just gets nothing.
 */
export const previewLink = async (url: string): Promise<PageMeta> => {
  try {
    const page = await fetchUrl(url, {
      accept: 'text/html,application/xhtml+xml;q=0.9,image/*;q=0.8,*/*;q=0.5',
      maxBytes: PAGE_MAX_BYTES,
      overLimit: 'truncate',
      compressed: true,
    })
    if (page.contentType.startsWith('image/')) {
      return { ...NO_META, imageUrl: page.url.toString() }
    }
    return isHtml(page.contentType) ? readPageMeta(decodeHtml(page.body, page.contentType), page.url) : NO_META
  } catch {
    return NO_META
  }
}
