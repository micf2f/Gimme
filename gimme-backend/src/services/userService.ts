import bcrypt from 'bcrypt'
import type { Types } from 'mongoose'
import { env } from '../config/env.js'
import { languageOf } from '../config/languages.js'
import { AppError, linkExpiredError } from '../errors/AppError.js'
import { mailer, sendInBackground } from '../mail/mailer.js'
import { passwordResetEmail, verifyEmailEmail } from '../mail/templates/accountEmails.js'
import { AuthToken, type AuthTokenType } from '../models/authToken.js'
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

const userNotFound = () => new AppError(404, 'userNotFound', 'User not found')
const sessionExpired = () => new AppError(401, 'sessionExpired', 'Session expired')

type UserFields = Pick<UserDoc, '_id' | 'email' | 'nickname' | 'theme'>
  & Partial<Pick<UserDoc, 'language' | 'emailVerifiedAt' | 'notifyReservations' | 'emailVerifySends'>>

/** Sends of the last 24 h, oldest first */
const recentSends = (sends: Date[] = []) =>
  sends.filter(at => Date.now() - at.getTime() < LINK_EMAIL_WINDOW_MS).sort((a, b) => a.getTime() - b.getTime())

const toPublicUser = (user: UserFields) => {
  const recent = recentSends(user.emailVerifySends)
  const waiting = !user.emailVerifiedAt
  return {
    id: user._id.toString(),
    email: user.email,
    nickname: user.nickname,
    theme: user.theme ?? null,
    language: languageOf(user.language),
    emailVerified: !waiting,
    // Emails go out only when emailVerified is true too
    notifyReservations: user.notifyReservations ?? false,
    // While waiting for the confirm link: when today's "confirm your email" limit frees up again (null = can send)
    newLinkAvailableAt: waiting && recent.length >= LINK_EMAILS_PER_DAY
      ? new Date(recent[0].getTime() + LINK_EMAIL_WINDOW_MS).toISOString()
      : null,
    newLinksLeft: Math.max(0, LINK_EMAILS_PER_DAY - recent.length),
  }
}

const createToken = async (type: AuthTokenType, userId: Types.ObjectId, ttlMs: number) => {
  const token = generateOpaqueToken()
  await AuthToken.create({ type, userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) })
  return token
}

/** Email links: only the newest one works */
const createLinkToken = async (type: AuthTokenType, userId: Types.ObjectId, ttlMs: number) => {
  await AuthToken.deleteMany({ type, userId })
  return createToken(type, userId, ttlMs)
}

/** Every token works once: the user id, or null when it's unknown or expired */
const useToken = async (type: AuthTokenType, token: string) => {
  const stored = await AuthToken.findOneAndDelete({ type, tokenHash: hashToken(token) })
  return stored && stored.expiresAt.getTime() >= Date.now() ? stored.userId : null
}

const authResult = async (user: UserFields) => ({
  user: toPublicUser(user),
  accessToken: signAccessToken(user._id.toString()),
  refreshToken: await createToken('refresh', user._id, REFRESH_TTL_MS),
})

/**
 * Takes one of the account's daily link-email slots, atomically: forgets sends older than 24 h, then adds one
 * only while `field.<limit - 1>` doesn't exist (= fewer than the limit). The updated user, or null at the limit.
 */
const takeLinkEmailSlot = async (userId: Types.ObjectId, field: 'emailVerifySends' | 'passwordResetSends') => {
  await User.updateOne({ _id: userId }, { $pull: { [field]: { $lt: new Date(Date.now() - LINK_EMAIL_WINDOW_MS) } } })
  return User.findOneAndUpdate(
    { _id: userId, [`${field}.${LINK_EMAILS_PER_DAY - 1}`]: { $exists: false } },
    { $push: { [field]: new Date() } },
    { returnDocument: 'after' },
  )
}

export const register = async ({ email, nickname, password, theme, language }: RegisterInput) => {
  if (await User.exists({ email })) {
    throw new AppError(409, 'emailTaken', 'Email is already registered')
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const user = await User.create({ email, nickname, passwordHash, theme: theme ?? null, language })
  try {
    await createDefaultWishlist(user._id)
  } catch (error) {
    await User.deleteOne({ _id: user._id })
    throw error
  }
  return authResult(user)
}

export const login = async ({ email, password }: LoginInput) => {
  const user = await User.findOne({ email }).select('+passwordHash')
  // The same error for an unknown email and a wrong password, so accounts can't be probed
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, 'invalidCredentials', 'Invalid email or password')
  }
  return authResult(user)
}

export const refresh = async (refreshToken: string | undefined) => {
  if (!refreshToken) {
    throw new AppError(401, 'notAuthenticated', 'Not authenticated')
  }
  const userId = await useToken('refresh', refreshToken)
  const user = userId && await User.findById(userId)
  if (!user) {
    throw sessionExpired()
  }
  return authResult(user)
}

export const logout = async (refreshToken: string | undefined) => {
  if (refreshToken) {
    await AuthToken.deleteOne({ type: 'refresh', tokenHash: hashToken(refreshToken) })
  }
}

/** Always the same answer and timing whether the account exists or not; over the daily limit nothing is sent */
export const requestPasswordReset = async (email: string) => {
  const user = await User.findOne({ email })
  if (!user || !(await takeLinkEmailSlot(user._id, 'passwordResetSends'))) {
    return
  }
  const token = await createLinkToken('password_reset', user._id, PASSWORD_RESET_TTL_MS)
  const link = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`
  sendInBackground(() => ({ to: user.email, ...passwordResetEmail(languageOf(user.language), { nickname: user.nickname, link }) }), 'password reset')
}

/** Logs the user out on every device: old sessions might belong to whoever knew the old password */
export const resetPassword = async ({ token, password }: ResetPasswordInput) => {
  const userId = await useToken('password_reset', token)
  const user = userId && await User.findByIdAndUpdate(userId, { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) })
  if (!user) {
    throw new AppError(400, 'resetLinkInvalid', 'Reset link is invalid or expired')
  }
  await AuthToken.deleteMany({ userId: user._id })
}

export const getUserById = async (id: string) => {
  const user = await User.findById(id)
  if (!user) {
    throw userNotFound()
  }
  return toPublicUser(user)
}

export const updateUser = async (id: string, changes: UpdateUserInput) => {
  const user = await User.findByIdAndUpdate(id, { $set: changes }, { returnDocument: 'after', runValidators: true })
  if (!user) {
    throw userNotFound()
  }
  return toPublicUser(user)
}

/**
 * The "email notifications" switch. Turning it on with an unconfirmed email keeps the wish and sends a
 * "confirm your email" link (again on every call, up to the daily limit); notifications start once it's opened.
 */
export const setNotifications = async (id: string, enabled: boolean) => {
  const user = await User.findByIdAndUpdate(id, { $set: { notifyReservations: enabled } }, { returnDocument: 'after' })
  if (!user) {
    throw userNotFound()
  }
  if (!enabled || user.emailVerifiedAt) {
    return toPublicUser(user)
  }

  const updated = await takeLinkEmailSlot(user._id, 'emailVerifySends')
  if (!updated) {
    throw new AppError(429, 'tooManyLinks', 'You’ve asked for new links too many times today. Check your Spam or Promotions folder, or try again tomorrow')
  }
  const token = await createLinkToken('email_verify', user._id, EMAIL_VERIFY_TTL_MS)
  await mailer.send({
    to: user.email,
    ...verifyEmailEmail(languageOf(user.language), {
      nickname: user.nickname,
      link: `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`,
    }),
  })
  return toPublicUser(updated)
}

/** Works logged out too: the link may open in another browser */
export const verifyEmail = async (token: string) => {
  const userId = await useToken('email_verify', token)
  const user = userId && await User.findByIdAndUpdate(userId, { $set: { emailVerifiedAt: new Date() } }, { returnDocument: 'after' })
  if (!user) {
    throw linkExpiredError()
  }
  return { notifyReservations: user.notifyReservations }
}

/**
 * Hard delete, so the email can be registered again. The user goes last: if something fails midway, a retry
 * finishes the cleanup. Guests with reservations get a "this wishlist was deleted" email afterwards.
 */
export const deleteAccount = async (id: string, password: string) => {
  const user = await User.findById(id).select('+passwordHash')
  if (!user) {
    throw userNotFound()
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    // 403, not 401: the session is fine, so the frontend must not treat this as "logged out"
    throw new AppError(403, 'wrongPassword', 'Wrong password')
  }
  const notifyGuests = await clearReservationsForOwner(user._id, user.nickname, user.language)
  await deleteItemsByOwner(user._id)
  await deleteImagesByOwner(user._id)
  await deleteWishlistsByOwner(user._id)
  await AuthToken.deleteMany({ userId: user._id })
  await User.deleteOne({ _id: user._id })
  notifyGuests()
}
