import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import type { Types } from 'mongoose'
import sharp from 'sharp'
import {
  IMAGE_FETCH_MAX_REDIRECTS,
  IMAGE_FETCH_TIMEOUT_MS,
  IMAGE_MAX_BYTES,
  IMAGE_MAX_SIDE,
} from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { Image } from '../models/image.js'

/** Where a new item photo comes from: an uploaded/pasted file, or a link we download ourselves */
export type ImageSource = { kind: 'file', buffer: Buffer } | { kind: 'url', url: string }

const OUTPUT_TYPE = 'image/webp'

/**
 * Validates and normalises any photo: auto-rotates (phone EXIF), fits into IMAGE_MAX_SIDE, converts to WebP.
 * Anything sharp can't decode (PDF, HTML, broken file...) is rejected here, whatever its extension or MIME type said.
 */
const processImage = async (input: Buffer) => {
  try {
    const { data, info } = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize({ width: IMAGE_MAX_SIDE, height: IMAGE_MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height }
  } catch {
    throw new AppError(400, 'unsupportedImage', 'This file is not a supported image (use JPG, PNG, WebP, GIF or AVIF)')
  }
}

// ---------- Downloading a link (SSRF-safe) ----------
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

const linkError = (code = 'imageDownloadFailed', message = 'Couldn\'t download the image from this link') =>
  new AppError(400, code, message)

/** DNS lookup used by http(s).get: refuses to connect if the name resolves to a private/internal address */
const safeLookup = ((hostname: string, options: dns.LookupOptions, callback: (...args: unknown[]) => void) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error)
      return
    }
    if (addresses.length === 0 || addresses.some(entry => isBlockedIp(entry.address))) {
      callback(linkError('imagePrivateAddress', 'This link points to a private address'))
      return
    }
    if (options.all) {
      callback(null, addresses)
    } else {
      callback(null, addresses[0].address, addresses[0].family)
    }
  })
}) as unknown as typeof dns.lookup

type Fetched = { status: number, location?: string, contentType: string, body?: Buffer }

const requestOnce = (url: URL, signal: AbortSignal): Promise<Fetched> => new Promise((resolve, reject) => {
  // Node skips `lookup` for literal IPs, so check those here
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (net.isIP(host) && isBlockedIp(host)) {
    reject(linkError('imagePrivateAddress', 'This link points to a private address'))
    return
  }

  const client = url.protocol === 'https:' ? https : http
  const request = client.get(url, {
    lookup: safeLookup,
    signal,
    headers: {
      // Some shops refuse requests without a browser-like agent
      'User-Agent': 'Mozilla/5.0 (compatible; GimmeBot/1.0; +wishlist image preview)',
      'Accept': 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5',
      'Accept-Encoding': 'identity',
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
    if (declaredLength > IMAGE_MAX_BYTES) {
      response.destroy()
      reject(linkError('imageTooLarge', 'The image is too large (max 5 MB)'))
      return
    }

    const chunks: Buffer[] = []
    let received = 0
    response.on('data', (chunk: Buffer) => {
      received += chunk.length
      if (received > IMAGE_MAX_BYTES) {
        response.destroy()
        reject(linkError('imageTooLarge', 'The image is too large (max 5 MB)'))
        return
      }
      chunks.push(chunk)
    })
    response.on('end', () => resolve({ status, contentType, body: Buffer.concat(chunks) }))
    response.on('error', reject)
  })
  request.on('error', reject)
})

const downloadImage = async (rawUrl: string): Promise<Buffer> => {
  const signal = AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS)
  let url = new URL(rawUrl)

  try {
    for (let redirects = 0; ; redirects++) {
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw linkError()
      }

      const result = await requestOnce(url, signal)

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
      if (result.contentType.startsWith('text/html')) {
        throw linkError('imageLinkIsPage', 'This link opens a web page, not an image. Right-click the photo → "Copy image address", or paste a screenshot')
      }
      return result.body
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error
    }
    // Timeouts, DNS failures, refused connections, TLS errors...
    throw linkError()
  }
}

// ---------- Storage ----------

export type SavedImage = {
  id: Types.ObjectId
  /** height / width of the stored photo: lets the frontend reserve the right space before it loads */
  aspect: number
}

/** Turns any source into a stored WebP image */
export const saveImage = async (ownerId: Types.ObjectId | string, source: ImageSource): Promise<SavedImage> => {
  const original = source.kind === 'file' ? source.buffer : await downloadImage(source.url)
  const { data, width, height } = await processImage(original)
  const image = await Image.create({ ownerId, contentType: OUTPUT_TYPE, data, size: data.length, width, height })
  return { id: image._id, aspect: Math.round((height / width) * 1000) / 1000 }
}

export const getImage = async (id: string) => {
  const image = await Image.findById(id).select('contentType data').lean()
  if (!image) {
    throw new AppError(404, 'imageNotFound', 'Image not found')
  }
  return { contentType: image.contentType, data: Buffer.from(image.data.buffer) }
}

/**
 * A copy of a stored photo for emails: JPEG (Outlook can't show WebP), 440px wide = sharp at the card's
 * 220px on retina screens. null if the image is gone or unreadable: the email then shows the theme symbol.
 */
export const getEmailPhoto = async (id: Types.ObjectId | string | null | undefined): Promise<Buffer | null> => {
  if (!id) return null
  try {
    const image = await Image.findById(id).select('data').lean()
    if (!image) return null
    return await sharp(Buffer.from(image.data.buffer))
      .resize({ width: 440, height: 880, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer()
  } catch (error) {
    console.error('Could not prepare a photo for an email:', error)
    return null
  }
}

export const deleteImage = async (id: Types.ObjectId | string | null | undefined) => {
  if (id) {
    await Image.deleteOne({ _id: id })
  }
}

export const deleteImagesByOwner = async (ownerId: Types.ObjectId | string) => {
  await Image.deleteMany({ ownerId })
}
