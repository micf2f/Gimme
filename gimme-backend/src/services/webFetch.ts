import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import type { Readable } from 'node:stream'
import zlib from 'node:zlib'
import { IMAGE_FETCH_MAX_REDIRECTS, IMAGE_FETCH_TIMEOUT_MS } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'

// ---------- Downloading a link typed by a user (SSRF-safe) ----------
// The server fetches URLs typed by users, so it must never be tricked into calling itself or the internal network
// (localhost, 10.x, cloud metadata 169.254.169.254, ...). Every resolved IP is checked, including after redirects.

const blockedRanges = new net.BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedRanges.addSubnet(address, prefix, 'ipv4')
}
for (const [address, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
] as const) {
  blockedRanges.addSubnet(address, prefix, 'ipv6')
}

const isBlockedIp = (address: string): boolean => {
  // IPv4 written as IPv6 (::ffff:127.0.0.1) → check the IPv4 part
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)
  if (mapped) {
    return blockedRanges.check(mapped[1], 'ipv4')
  }
  return blockedRanges.check(address, net.isIPv6(address) ? 'ipv6' : 'ipv4')
}

export const linkError = (code = 'imageDownloadFailed', message = 'Couldn\'t download the image from this link') =>
  new AppError(400, code, message)

const privateAddressError = () => linkError('imagePrivateAddress', 'This link points to a private address')
const tooLargeError = () => linkError('imageTooLarge', 'The image is too large (max 5 MB)')

/** DNS lookup used by http(s).get: refuses to connect if the name resolves to a private/internal address */
const safeLookup = ((hostname: string, options: dns.LookupOptions, callback: (...args: unknown[]) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error)
      return
    }
    if (addresses.length === 0 || addresses.some(entry => isBlockedIp(entry.address))) {
      callback(privateAddressError())
      return
    }
    if (options.all) {
      callback(null, addresses)
    } else {
      callback(null, addresses[0].address, addresses[0].family)
    }
  })
}) as unknown as typeof dns.lookup

export type FetchOptions = {
  /** The Accept header */
  accept: string
  /** Most bytes we read (after unpacking) */
  maxBytes: number
  /**
   * What happens past maxBytes: 'error' = imageTooLarge (images: half a picture is useless),
   * 'truncate' = keep the first maxBytes (web pages: what we need is near the top)
   */
  overLimit: 'error' | 'truncate'
  /** Ask for gzip / br / deflate and unpack it (web pages; images are already compressed) */
  compressed?: boolean
}

export type Fetched = {
  contentType: string
  body: Buffer
  /** Where we ended up after redirects (relative links on a page are resolved against it) */
  url: URL
}

type Response = { status: number, location?: string, contentType: string, body?: Buffer }

/** The response stream, unpacked when the server compressed it */
const unpacked = (response: http.IncomingMessage): Readable => {
  const encoding = (response.headers['content-encoding'] ?? '').toLowerCase().trim()
  if (encoding === 'gzip' || encoding === 'x-gzip') return response.pipe(zlib.createGunzip())
  if (encoding === 'br') return response.pipe(zlib.createBrotliDecompress())
  if (encoding === 'deflate') return response.pipe(zlib.createInflate())
  return response
}

const requestOnce = (url: URL, options: FetchOptions, signal: AbortSignal): Promise<Response> => new Promise((resolve, reject) => {
  // Node skips `lookup` for literal IPs, so check those here
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (net.isIP(host) && isBlockedIp(host)) {
    reject(privateAddressError())
    return
  }

  const client = url.protocol === 'https:' ? https : http
  const request = client.get(url, {
    lookup: safeLookup,
    signal,
    headers: {
      // Some shops refuse requests without a browser-like agent
      'User-Agent': 'Mozilla/5.0 (compatible; GimmeBot/1.0; +wishlist link preview)',
      'Accept': options.accept,
      'Accept-Language': 'en,uk;q=0.9,ru;q=0.8',
      'Accept-Encoding': options.compressed ? 'gzip, deflate, br' : 'identity',
    },
  }, (response) => {
    const status = response.statusCode ?? 0
    const contentType = (response.headers['content-type'] ?? '').toLowerCase()

    if (status >= 300 && status < 400) {
      response.resume()
      resolve({ status, location: response.headers.location, contentType })
      return
    }
    if (status !== 200) {
      response.resume()
      resolve({ status, contentType })
      return
    }

    const declaredLength = Number(response.headers['content-length'])
    const encoded = Boolean(response.headers['content-encoding'])
    if (options.overLimit === 'error' && !encoded && declaredLength > options.maxBytes) {
      response.destroy()
      reject(tooLargeError())
      return
    }

    const stream = unpacked(response)
    const chunks: Buffer[] = []
    let received = 0
    let done = false
    const finish = () => {
      if (done) return
      done = true
      resolve({ status, contentType, body: Buffer.concat(chunks) })
    }

    stream.on('data', (chunk: Buffer) => {
      if (done) return
      const room = options.maxBytes - received
      if (chunk.length > room) {
        response.destroy()
        if (options.overLimit === 'error') {
          done = true
          reject(tooLargeError())
          return
        }
        chunks.push(chunk.subarray(0, room))
        received = options.maxBytes
        finish()
        return
      }
      received += chunk.length
      chunks.push(chunk)
    })
    stream.on('end', finish)
    stream.on('error', (error) => {
      if (done) return
      done = true
      reject(error)
    })
    response.on('error', (error) => {
      if (done) return
      done = true
      reject(error)
    })
  })
  request.on('error', reject)
})

/** Downloads a user's link: http(s) only, private addresses refused, ≤ 3 redirects, 10 s in total */
export const fetchUrl = async (rawUrl: string | URL, options: FetchOptions): Promise<Fetched> => {
  const signal = AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS)
  let url = new URL(rawUrl)

  try {
    for (let redirects = 0; ; redirects++) {
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw linkError()
      }

      const result = await requestOnce(url, options, signal)

      if (result.location) {
        if (redirects >= IMAGE_FETCH_MAX_REDIRECTS) {
          throw linkError()
        }
        url = new URL(result.location, url)
        continue
      }
      if (result.status !== 200 || !result.body) {
        throw linkError()
      }
      return { contentType: result.contentType, body: result.body, url }
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error
    }
    // Timeouts, DNS failures, refused connections, TLS errors...
    throw linkError()
  }
}

export const isHtml = (contentType: string) =>
  contentType.startsWith('text/html') || contentType.startsWith('application/xhtml')
