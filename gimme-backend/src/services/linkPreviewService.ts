import { decodeHtml, NO_META, type PageMeta, readPageMeta } from './pageMeta.js'
import { fetchUrl, isHtml } from './webFetch.js'

// What link previews need is in <head> or near the top
const PAGE_MAX_BYTES = 2 * 1024 * 1024

const fetchPage = (url: string) => fetchUrl(url, {
  accept: 'text/html,application/xhtml+xml;q=0.9,image/*;q=0.8,*/*;q=0.5',
  maxBytes: PAGE_MAX_BYTES,
  overLimit: 'truncate',
  compressed: true,
})

const readHtml = (page: Awaited<ReturnType<typeof fetchPage>>) => decodeHtml(page.body, page.contentType)

/**
 * Shopify shows prices in the currency of the country the request comes from, which for us is the server's.
 * The page says which country it assumed; `?country=` asks for the person's own.
 */
const inPersonsCountry = async (url: URL, html: string, country: string | undefined) => {
  const assumed = /Shopify\.country\s*=\s*"([A-Z]{2})"/.exec(html)?.[1]
  if (!country || !assumed || assumed === country) return html
  const local = new URL(url)
  local.searchParams.set('country', country)
  const page = await fetchPage(local.toString()).catch(() => null)
  return page && isHtml(page.contentType) ? readHtml(page) : html
}

/**
 * Photo link, product name and price from a shop link, each may be missing. Never fails because of the page
 * (blocked bots, captchas, timeouts, private addresses): the form just gets nothing. `country`: the person's,
 * two letters, for shops that price by location.
 */
export const previewLink = async (url: string, country?: string): Promise<PageMeta> => {
  try {
    const page = await fetchPage(url)
    if (page.contentType.startsWith('image/')) {
      return { ...NO_META, imageUrl: page.url.toString() }
    }
    if (!isHtml(page.contentType)) return NO_META
    return readPageMeta(await inPersonsCountry(page.url, readHtml(page), country), page.url)
  } catch {
    return NO_META
  }
}
