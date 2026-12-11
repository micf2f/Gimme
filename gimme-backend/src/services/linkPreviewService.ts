import { decodeHtml, readPageMeta, type PageMeta } from './pageMeta.js'
import { fetchUrl, isHtml } from './webFetch.js'

/** Web pages: what link previews need is in <head> or near the top, so we never read more than this */
const PAGE_MAX_BYTES = 2 * 1024 * 1024

const nothing: PageMeta = { imageUrl: null, title: null, price: null }

/**
 * What a shop link tells about the wish: photo link, product name, price. Each one may be missing.
 * Never fails on the page's side (blocked bots, captchas, timeouts, private addresses): the form just
 * gets nothing and works as before.
 */
export const previewLink = async (url: string): Promise<PageMeta> => {
  try {
    const page = await fetchUrl(url, {
      accept: 'text/html,application/xhtml+xml;q=0.9,image/*;q=0.8,*/*;q=0.5',
      maxBytes: PAGE_MAX_BYTES,
      overLimit: 'truncate',
      compressed: true,
    })
    // A direct image link is its own photo
    if (page.contentType.startsWith('image/')) {
      return { ...nothing, imageUrl: page.url.toString() }
    }
    if (!isHtml(page.contentType)) {
      return nothing
    }
    return readPageMeta(decodeHtml(page.body, page.contentType), page.url)
  } catch {
    return nothing
  }
}
