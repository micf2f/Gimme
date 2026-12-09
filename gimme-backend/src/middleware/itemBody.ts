import type { RequestHandler } from 'express'
import multer from 'multer'
import type { z } from 'zod'
import { IMAGE_MAX_BYTES } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'

/**
 * Item create/edit accepts two body formats:
 * - JSON (`Content-Type: application/json`) when there's no file to upload;
 * - multipart/form-data with a `data` part (the same JSON as a string) and an optional `image` file part.
 * Files stay in memory (max 5 MB) and are checked/converted by sharp in imageService.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMAGE_MAX_BYTES, files: 1, fields: 5, fieldSize: 64 * 1024 },
}).single('image')

const parseUpload: RequestHandler = (req, res, next) => {
  upload(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(error.code === 'LIMIT_FILE_SIZE'
        ? new AppError(413, 'imageTooLarge', 'The image is too large (max 5 MB)')
        : new AppError(400, 'invalidUpload', `Invalid upload: ${error.message}`))
      return
    }
    next(error)
  })
}

/** Multipart: the fields arrive as JSON inside the `data` part */
const unwrapData: RequestHandler = (req, _res, next) => {
  if (req.is('multipart/form-data')) {
    const raw: unknown = req.body?.data
    try {
      req.body = typeof raw === 'string' && raw ? JSON.parse(raw) : {}
    } catch {
      throw new AppError(400, 'invalidRequest', 'The "data" part must be valid JSON')
    }
  }
  next()
}

/** Validates the fields; a file and `imageUrl` together are ambiguous, so they're rejected */
const validate = (schema: z.ZodType): RequestHandler => (req, _res, next) => {
  req.body = schema.parse(req.body ?? {})
  const sources = [req.file, req.body.imageUrl, req.body.removeImage].filter(Boolean).length
  if (sources > 1) {
    throw new AppError(400, 'invalidRequest', 'Send only one of: image file, imageUrl, removeImage')
  }
  next()
}

export const itemBody = (schema: z.ZodType): RequestHandler[] => [parseUpload, unwrapData, validate(schema)]
