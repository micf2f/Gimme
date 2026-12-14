import type { RequestHandler } from 'express'
import type { z } from 'zod'

/** Replaces `req.body` with the parsed value (a ZodError → 400) */
export const validateBody = (schema: z.ZodType): RequestHandler => (req, _res, next) => {
  req.body = schema.parse(req.body ?? {})
  next()
}
