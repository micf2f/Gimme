import type { Request, RequestHandler } from 'express'
import { AppError } from '../errors/AppError.js'
import { ACCESS_COOKIE, verifyAccessToken } from '../utils/tokens.js'

const userIdFromCookie = (req: Request) => {
  const token: unknown = req.cookies?.[ACCESS_COOKIE]
  return typeof token === 'string' ? verifyAccessToken(token) : null
}

export const requireUser: RequestHandler = (req, _res, next) => {
  const id = userIdFromCookie(req)
  if (!id) {
    throw new AppError(401, 'notAuthenticated', 'Not authenticated')
  }
  req.user = { id }
  next()
}

/** Public routes that act differently for a logged-in user: never fails */
export const optionalUser: RequestHandler = (req, _res, next) => {
  const id = userIdFromCookie(req)
  if (id) req.user = { id }
  next()
}

/** In handlers behind requireUser */
export const currentUserId = (req: Request) => req.user!.id
