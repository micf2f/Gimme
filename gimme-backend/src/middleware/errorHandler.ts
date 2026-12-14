import type { ErrorRequestHandler, RequestHandler } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import { AppError } from '../errors/AppError.js'

/**
 * Every error answer is `{ code, message }` (+ `params` / `errors`). Validation `errors` map each field to
 * message CODES too (the zod schemas use codes as messages), e.g. `{ nickname: ['nicknameTooShort'] }`.
 */

const notFoundBody = { code: 'notFound', message: 'Not found' }

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json(notFoundBody)
}

// Express detects error handlers by their 4 parameters, so `_next` must stay
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ code: err.code, message: err.message, ...(err.params && { params: err.params }) })
    return
  }
  if (err instanceof z.ZodError) {
    res.status(400).json({ code: 'validationFailed', message: 'Validation failed', errors: z.flattenError(err).fieldErrors })
    return
  }
  // Unique index, e.g. two parallel registrations with the same email
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'value'
    res.status(409).json(field === 'email'
      ? { code: 'emailTaken', message: 'Email is already registered' }
      : { code: 'alreadyExists', message: `${field} is already taken` })
    return
  }
  // express.json(): body over the limit or broken JSON
  if (err?.type === 'entity.too.large' || err?.type === 'entity.parse.failed') {
    res.status(err.type === 'entity.too.large' ? 413 : 400).json({ code: 'validationFailed', message: 'Invalid request body' })
    return
  }
  // Express's own client errors, e.g. a missing file under /assets
  if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
    res.status(err.status).json(err.status === 404 ? notFoundBody : { code: 'badRequest', message: 'Bad request' })
    return
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(404).json(notFoundBody)
    return
  }
  console.error(err)
  res.status(500).json({ code: 'serverError', message: 'Internal server error' })
}
