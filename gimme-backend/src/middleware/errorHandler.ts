import type { ErrorRequestHandler } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import { AppError } from '../errors/AppError.js'

// Express detects error handlers by their 4 parameters, so `_next` must stay even though it's unused
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ message: err.message })
    return
  }

  if (err instanceof z.ZodError) {
    res.status(400).json({ message: 'Validation failed', errors: z.flattenError(err).fieldErrors })
    return
  }

  // Mongo unique index violation, e.g. two parallel registrations with the same email
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'value'
    res.status(409).json({ message: `${field} is already taken` })
    return
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(404).json({ message: 'Not found' })
    return
  }

  console.error(err)
  res.status(500).json({ message: 'Internal server error' })
}
