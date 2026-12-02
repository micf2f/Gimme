import type { RequestHandler } from 'express'
import type { z } from 'zod'

/** Parses `req.body` with the schema (throws ZodError → 400) and replaces it with the parsed value. */
export const validateBody = (schema: z.ZodType): RequestHandler => (req, _res, next) => {
  req.body = schema.parse(req.body ?? {})
  next()
}
