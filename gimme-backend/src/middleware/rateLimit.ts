import { type Options, rateLimit } from 'express-rate-limit'

const tooManyRequests = { code: 'tooManyRequests', message: 'Too many requests, try again later' }

/** Counters live in memory: a restart resets them */
export const limiter = (minutes: number, limit: number, options: Partial<Options> = {}) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
  ...options,
})
