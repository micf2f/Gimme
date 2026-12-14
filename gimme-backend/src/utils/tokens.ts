import crypto from 'node:crypto'
import type { CookieOptions, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env, isProd } from '../config/env.js'

export const ACCESS_COOKIE = 'gimme_access'
export const REFRESH_COOKIE = 'gimme_refresh'

const ACCESS_TTL_MS = 15 * 60 * 1000
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000

const baseCookie: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
}

// Refresh cookie is only sent to the endpoints that need it
const REFRESH_COOKIE_PATH = '/api/user'

export const signAccessToken = (userId: string) =>
  jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TTL_MS / 1000 })

/** Returns the user id, or null when the token is missing, invalid or expired. */
export const verifyAccessToken = (token: string): string | null => {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET)
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000
export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000
/** Link emails ("confirm your email", password reset) per account per 24 hours: the first one + 2 resends */
export const LINK_EMAILS_PER_DAY = 3
export const LINK_EMAIL_WINDOW_MS = 24 * 60 * 60 * 1000

/** Refresh / reset tokens are random strings; only their sha256 hash is stored in the DB. */
export const generateOpaqueToken = () => crypto.randomBytes(48).toString('base64url')

export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex')

export const setAuthCookies = (res: Response, accessToken: string, refreshToken: string) => {
  res.cookie(ACCESS_COOKIE, accessToken, { ...baseCookie, maxAge: ACCESS_TTL_MS })
  res.cookie(REFRESH_COOKIE, refreshToken, { ...baseCookie, maxAge: REFRESH_TTL_MS, path: REFRESH_COOKIE_PATH })
}

export const clearAuthCookies = (res: Response) => {
  res.clearCookie(ACCESS_COOKIE, baseCookie)
  res.clearCookie(REFRESH_COOKIE, { ...baseCookie, path: REFRESH_COOKIE_PATH })
}
