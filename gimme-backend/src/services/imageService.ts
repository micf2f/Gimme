import type { Types } from 'mongoose'
import sharp from 'sharp'
import { IMAGE_MAX_BYTES, IMAGE_MAX_SIDE } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { Image } from '../models/image.js'
import { decodeHtml, readPageMeta } from './pageMeta.js'
import { fetchUrl, isHtml, linkError } from './webFetch.js'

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

// ---------- Downloading a link ----------

const IMAGE_ACCEPT = 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5'

/**
 * Downloads the photo behind a link. A shop PAGE link works too: we take the photo the page shows in
 * link previews (og:image & co., see pageMeta.ts) and download that instead.
 */
const downloadImage = async (rawUrl: string): Promise<Buffer> => {
  const result = await fetchUrl(rawUrl, { accept: IMAGE_ACCEPT, maxBytes: IMAGE_MAX_BYTES, overLimit: 'error' })
  if (!isHtml(result.contentType)) {
    return result.body
  }
  const { imageUrl } = readPageMeta(decodeHtml(result.body, result.contentType), result.url)
  if (!imageUrl) {
    throw linkError('imageLinkIsPage', 'Couldn\'t find a photo on this page. Paste an image link or a screenshot instead')
  }
  const image = await fetchUrl(imageUrl, { accept: IMAGE_ACCEPT, maxBytes: IMAGE_MAX_BYTES, overLimit: 'error' })
  if (isHtml(image.contentType)) {
    throw linkError()
  }
  return image.body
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
