import bcrypt from 'bcrypt'
import type { Types } from 'mongoose'
import { env } from '../config/env.js'
import { type LanguageId, languageOf } from '../config/languages.js'
import type { ThemeId } from '../config/themes.js'
import { AppError } from '../errors/AppError.js'
import { mailer } from '../mail/mailer.js'
import { verifyEmailEmail } from '../mail/templates/emailVerification.js'
import { passwordResetEmail } from '../mail/templates/passwordReset.js'
import { AuthToken } from '../models/authToken.js'
import { User, type UserDoc } from '../models/user.js'
import type { LoginInput, RegisterInput, ResetPasswordInput, UpdateUserInput } from '../validation/userSchemas.js'
import {
  EMAIL_VERIFY_TTL_MS,
  LINK_EMAIL_WINDOW_MS,
  LINK_EMAILS_PER_DAY,
  generateOpaqueToken,
  hashToken,
  PASSWORD_RESET_TTL_MS,
  REFRESH_TTL_MS,
  signAccessToken,
} from '../utils/tokens.js'
import { deleteImagesByOwner } from './imageService.js'
import { deleteItemsByOwner } from './itemService.js'
import { clearReservationsForOwner } from './reservationService.js'
import { createDefaultWishlist, deleteWishlistsByOwner } from './wishlistService.js'

const BCRYPT_ROUNDS = 12

export type PublicUser = {
  id: string
  email: string
  nickname: string
  theme: ThemeId | null
  language: LanguageId
  emailVerified: boolean
  /** The owner's switch. Emails go out only when emailVerified is true too (on + not verified = waiting) */
  notifyReservations: boolean
  /** While waiting: the daily "confirm your email" limit is used up until this time (ISO); null = can send */
  newLinkAvailableAt: string | null
  /** While waiting: how many more "confirm your email" links can be sent today */
  newLinksLeft: number
}
export type AuthResult = { user: PublicUser, accessToken: string, refreshToken: string }

type UserFields = Pick<UserDoc, '_id' | 'email' | 'nickname' | 'theme'>
  & Partial<Pick<UserDoc, 'language' | 'emailVerifiedAt' | 'notifyReservations' | 'emailVerifySends'>>

/** Sends of the last 24 h, oldest first */
const recentSends = (sends: Date[] = []) =>
  sends.filter(at => Date.now() - at.getTime() < LINK_EMAIL_WINDOW_MS).sort((a, b) => a.getTime() - b.getTime())

const newLinkAvailableAt = (user: UserFields): string | null => {
  if (user.emailVerifiedAt) return null
  const recent = recentSends(user.emailVerifySends)
  if (recent.length < LINK_EMAILS_PER_DAY) return null
  return new Date(recent[0].getTime() + LINK_EMAIL_WINDOW_MS).toISOString()
}

/**
 * Takes one of the account's daily link-email slots, atomically: forgets sends older than 24 h, then adds one
 * only while fewer than the limit are left (`field.<limit - 1>` missing = fewer than the limit).
 * Returns the updated user, or null when today's limit is used up.
 */
const takeLinkEmailSlot = async (userId: Types.ObjectId, field: 'emailVerifySends' | 'passwordResetSends') => {
  await User.updateOne({ _id: userId }, { $pull: { [field]: { $lt: new Date(Date.now() - LINK_EMAIL_WINDOW_MS) } } })
  return User.findOneAndUpdate(
    { _id: userId, [`${field}.${LINK_EMAILS_PER_DAY - 1}`]: { $exists: false } },
    { $push: { [field]: new Date() } },
    { returnDocument: 'after' },
  )
}

const toPublicUser = (user: UserFields): PublicUser => ({
  id: user._id.toString(),
  email: user.email,
  nickname: user.nickname,
  theme: user.theme ?? null,
  language: languageOf(user.language),
  emailVerified: Boolean(user.emailVerifiedAt),
  notifyReservations: user.notifyReservations ?? false,
  newLinkAvailableAt: newLinkAvailableAt(user),
  newLinksLeft: Math.max(0, LINK_EMAILS_PER_DAY - recentSends(user.emailVerifySends).length),
})

const issueTokens = async (userId: Types.ObjectId | string) => {
  const refreshToken = generateOpaqueToken()
  await AuthToken.create({
    type: 'refresh',
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  })
  return { accessToken: signAccessToken(userId.toString()), refreshToken }
}

export const register = async ({ email, nickname, password, theme, language }: RegisterInput): Promise<AuthResult> => {
  if (await User.exists({ email })) {
    throw new AppError(409, 'emailTaken', 'Email is already registered')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const user = await User.create({ email, nickname, passwordHash, theme: theme ?? null, language })

  try {
    await createDefaultWishlist(user._id)
  } catch (error) {
    // Don't leave an account without its wishlist
    await User.deleteOne({ _id: user._id })
    throw error
  }

  return { user: toPublicUser(user), ...(await issueTokens(user._id)) }
}

export const login = async ({ email, password }: LoginInput): Promise<AuthResult> => {
  const user = await User.findOne({ email }).select('+passwordHash')

  // Same error for unknown email and wrong password, so accounts can't be probed
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, 'invalidCredentials', 'Invalid email or password')
  }

  return { user: toPublicUser(user), ...(await issueTokens(user._id)) }
}

/** Swaps a valid refresh token for a new pair. Each refresh token works only once. */
export const refresh = async (refreshToken: string | undefined): Promise<AuthResult> => {
  if (!refreshToken) {
    throw new AppError(401, 'notAuthenticated', 'Not authenticated')
  }

  const stored = await AuthToken.findOneAndDelete({ type: 'refresh', tokenHash: hashToken(refreshToken) })
  if (!stored || stored.expiresAt.getTime() < Date.now()) {
    throw new AppError(401, 'sessionExpired', 'Session expired')
  }

  const user = await User.findById(stored.userId)
  if (!user) {
    throw new AppError(401, 'sessionExpired', 'Session expired')
  }

  return { user: toPublicUser(user), ...(await issueTokens(user._id)) }
}

export const logout = async (refreshToken: string | undefined) => {
  if (refreshToken) {
    await AuthToken.deleteOne({ type: 'refresh', tokenHash: hashToken(refreshToken) })
  }
}

/**
 * Emails a one-time reset link if the account exists.
 * Callers always get the same response, so this can't be used to check which emails are registered.
 */
export const requestPasswordReset = async (email: string) => {
  const user = await User.findOne({ email })
  if (!user) {
    return
  }
  // Daily limit (first email + 2 resends): silently nothing, so the answer still never reveals an account
  if (!(await takeLinkEmailSlot(user._id, 'passwordResetSends'))) {
    return
  }

  // Only the newest link works
  await AuthToken.deleteMany({ type: 'password_reset', userId: user._id })

  const token = generateOpaqueToken()
  await AuthToken.create({
    type: 'password_reset',
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  })

  const link = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`

  // Not awaited: response time stays the same whether or not the email exists
  mailer.send({
    to: user.email,
    ...passwordResetEmail(languageOf(user.language), { nickname: user.nickname, link }),
  }).catch(error => console.error('Failed to send password reset email:', error))
}

/** Sets a new password from a reset link and logs the user out on all devices. */
export const resetPassword = async ({ token, password }: ResetPasswordInput) => {
  const stored = await AuthToken.findOneAndDelete({ type: 'password_reset', tokenHash: hashToken(token) })
  if (!stored || stored.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'resetLinkInvalid', 'Reset link is invalid or expired')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const user = await User.findByIdAndUpdate(stored.userId, { passwordHash })
  if (!user) {
    throw new AppError(400, 'resetLinkInvalid', 'Reset link is invalid or expired')
  }

  // Old sessions might belong to whoever knew the old password
  await AuthToken.deleteMany({ userId: user._id })
}

export const getUserById = async (id: string): Promise<PublicUser> => {
  const user = await User.findById(id)
  if (!user) {
    throw new AppError(404, 'userNotFound', 'User not found')
  }
  return toPublicUser(user)
}

export const updateUser = async (id: string, { nickname, theme, language }: UpdateUserInput): Promise<PublicUser> => {
  const changes: Record<string, unknown> = {}
  if (nickname !== undefined) changes.nickname = nickname
  if (theme !== undefined) changes.theme = theme
  if (language !== undefined) changes.language = language

  const user = await User.findByIdAndUpdate(id, { $set: changes }, { returnDocument: 'after', runValidators: true })
  if (!user) {
    throw new AppError(404, 'userNotFound', 'User not found')
  }
  return toPublicUser(user)
}

/**
 * The "email notifications" switch. Off and on are instant once the email is confirmed. Turning it on with
 * an unconfirmed email saves the wish to be notified and sends a "confirm your email" link (calling it
 * again resends; the first email + 2 resends per 24 h); notifications start when the link is opened.
 */
export const setNotifications = async (id: string, enabled: boolean): Promise<PublicUser> => {
  const user = await User.findByIdAndUpdate(id, { $set: { notifyReservations: enabled } }, { returnDocument: 'after' })
  if (!user) {
    throw new AppError(404, 'userNotFound', 'User not found')
  }
  if (!enabled || user.emailVerifiedAt) {
    return toPublicUser(user)
  }

  const slot = await takeLinkEmailSlot(user._id, 'emailVerifySends')
  if (!slot) {
    throw new AppError(429, 'tooManyLinks', 'You’ve asked for new links too many times today. Check your Spam or Promotions folder, or try again tomorrow')
  }

  // Only the newest link works
  await AuthToken.deleteMany({ type: 'email_verify', userId: user._id })
  const token = generateOpaqueToken()
  await AuthToken.create({
    type: 'email_verify',
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
  })

  await mailer.send({
    to: user.email,
    ...verifyEmailEmail(languageOf(user.language), {
      nickname: user.nickname,
      link: `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`,
    }),
  })

  return toPublicUser(slot)
}

/** Opens a "confirm your email" link. Works without being logged in (the link may open in another browser). */
export const verifyEmail = async (token: string) => {
  const stored = await AuthToken.findOneAndDelete({ type: 'email_verify', tokenHash: hashToken(token) })
  if (!stored || stored.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'linkExpired', 'This link has expired or was already used')
  }
  const user = await User.findByIdAndUpdate(stored.userId, { $set: { emailVerifiedAt: new Date() } }, { returnDocument: 'after' })
  if (!user) {
    throw new AppError(400, 'linkExpired', 'This link has expired or was already used')
  }
  return { notifyReservations: user.notifyReservations }
}

/**
 * Hard delete: reservation data, items, images, wishlists, sessions, then the user, so the email can be
 * registered again. Guests who had reserved something get a "this wishlist was deleted" email afterwards.
 */
export const deleteAccount = async (id: string, password: string) => {
  const user = await User.findById(id).select('+passwordHash')
  if (!user) {
    throw new AppError(404, 'userNotFound', 'User not found')
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    // 403, not 401: the session is fine, so the frontend must not treat this as "logged out"
    throw new AppError(403, 'wrongPassword', 'Wrong password')
  }

  // User goes last: if something fails midway, retrying finishes the cleanup
  const notifyGuests = await clearReservationsForOwner(user._id, user.nickname, languageOf(user.language))
  await deleteItemsByOwner(user._id)
  await deleteImagesByOwner(user._id)
  await deleteWishlistsByOwner(user._id)
  await AuthToken.deleteMany({ userId: user._id })
  await User.deleteOne({ _id: user._id })
  notifyGuests()
}
