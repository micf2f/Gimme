import type { RequestHandler } from 'express'
import { AppError } from '../errors/AppError.js'
import { ACCESS_COOKIE, verifyAccessToken } from '../utils/tokens.js'

export const requireUser: RequestHandler = (req, _res, next) => {
  const token: unknown = req.cookies?.[ACCESS_COOKIE]
  const userId = typeof token === 'string' ? verifyAccessToken(token) : null

  if (!userId) {
    throw new AppError(401, 'notAuthenticated', 'Not authenticated')
  }

  req.user = { id: userId }
  next()
}
