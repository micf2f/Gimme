import type { RequestHandler } from 'express'
import { ACCESS_COOKIE, verifyAccessToken } from '../utils/tokens.js'

/** Public routes that act differently for a logged-in user: sets req.user when the access cookie is valid, never fails */
export const optionalUser: RequestHandler = (req, _res, next) => {
  const token: unknown = req.cookies?.[ACCESS_COOKIE]
  const userId = typeof token === 'string' ? verifyAccessToken(token) : null
  if (userId) {
    req.user = { id: userId }
  }
  next()
}
