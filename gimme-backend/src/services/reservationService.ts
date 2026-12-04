import type { Types } from 'mongoose'
import { env } from '../config/env.js'
import { RESERVATION_CONFIRM_TTL_MS, RESERVATIONS_PER_EMAIL } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { mailer, type MailMessage } from '../mail/mailer.js'
import { confirmReservationEmail, reservedEmail, wishlistDeletedEmail } from '../mail/templates/reservation.js'
import { Item } from '../models/item.js'
import { ReservationQuota } from '../models/reservationQuota.js'
import { ReservationRequest } from '../models/reservationRequest.js'
import { User } from '../models/user.js'
import { Wishlist } from '../models/wishlist.js'
import { generateOpaqueToken, hashToken } from '../utils/tokens.js'
import { findWishlistBySlug } from './shareService.js'

/**
 * Guest reservations, no guest accounts:
 * 1. request: guest enters an email → "confirm" email; nothing is held yet
 * 2. confirm: first confirm wins → the wish is reserved → "reserved for you" email with a cancel link
 * 3. cancel: the cancel link frees the wish
 * The owner never learns who reserved (DTOs only have `isReserved`) and can't reserve their own wishes.
 */

export type ReservationResult = {
  itemTitle: string
  ownerNickname: string
  /** For the "open the wishlist" link on the result page */
  shareSlug: string
}

const ownListError = () => new AppError(403, 'You can’t reserve wishes from your own list')
const takenError = () => new AppError(409, 'Someone has already reserved this wish')

const wishlistLink = (slug: string) => `${env.CLIENT_URL}/share/${slug}`

/** Not awaited by callers that must answer the same way whatever happens; failures only go to the log */
const sendLater = (message: MailMessage, what: string) => {
  mailer.send(message).catch(error => console.error(`Failed to send ${what} email:`, error))
}

/** Takes one of the guest's 3 slots in this wishlist, atomically. false = limit reached. */
const takeQuota = async (wishlistId: Types.ObjectId, email: string): Promise<boolean> => {
  try {
    // No doc yet → upsert creates it with count 1. A doc at the limit doesn't match the filter, so the
    // upsert tries to insert a second {wishlistId, email} and hits the unique index instead.
    await ReservationQuota.updateOne(
      { wishlistId, email, count: { $lt: RESERVATIONS_PER_EMAIL } },
      { $inc: { count: 1 } },
      { upsert: true },
    )
    return true
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false
    throw error
  }
}

const releaseQuota = async (wishlistId: Types.ObjectId, email: string) => {
  await ReservationQuota.updateOne({ wishlistId, email, count: { $gt: 0 } }, { $inc: { count: -1 } })
}

/** Step 1. Always the same answer for a free wish, so it can't be used to probe emails. */
export const requestReservation = async (slug: string, itemId: string, email: string, viewerId?: string) => {
  const wishlist = await findWishlistBySlug(slug)
  const item = await Item.findOne({ _id: itemId, wishlistId: wishlist._id }).lean()
  if (!item) {
    throw new AppError(404, 'This wish is no longer on the list')
  }
  // The owner looking at their own share link while logged in. (Their email is checked on confirm,
  // so this answer never tells a stranger whose email it is.)
  if (viewerId && wishlist.ownerId.equals(viewerId)) {
    throw ownListError()
  }
  if (item.reservation) {
    throw takenError()
  }

  const owner = await User.findById(wishlist.ownerId).select('nickname').lean()
  if (!owner) {
    throw new AppError(404, 'Wishlist not found')
  }

  // Only the newest link per guest and wish works
  await ReservationRequest.deleteMany({ itemId: item._id, email })
  const token = generateOpaqueToken()
  await ReservationRequest.create({
    tokenHash: hashToken(token),
    itemId: item._id,
    wishlistId: wishlist._id,
    email,
    expiresAt: new Date(Date.now() + RESERVATION_CONFIRM_TTL_MS),
  })

  sendLater({
    to: email,
    ...confirmReservationEmail({
      title: item.title,
      ownerNickname: owner.nickname,
      link: `${env.CLIENT_URL}/reservations/confirm?token=${encodeURIComponent(token)}`,
      validFor: '24 hours',
    }),
  }, 'reservation confirm')
}

/** Step 2. Only the mailbox owner gets here, so the answers can be specific. */
export const confirmReservation = async (token: string): Promise<ReservationResult> => {
  const request = await ReservationRequest.findOneAndDelete({ tokenHash: hashToken(token) }).lean()
  if (!request || request.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'This link has expired or was already used')
  }

  const item = await Item.findById(request.itemId).lean()
  const wishlist = item && await Wishlist.findById(item.wishlistId).lean()
  const owner = wishlist && await User.findById(wishlist.ownerId).select('email nickname').lean()
  if (!item || !wishlist || !owner) {
    throw new AppError(404, 'This wish is no longer on the list')
  }
  const result: ReservationResult = { itemTitle: item.title, ownerNickname: owner.nickname, shareSlug: wishlist.shareSlug }

  if (owner.email === request.email) {
    throw ownListError()
  }
  if (item.reservation) {
    throw item.reservation.email === request.email
      ? new AppError(409, 'You’ve already reserved this wish')
      : takenError()
  }
  if (!(await takeQuota(wishlist._id, request.email))) {
    throw new AppError(409, `You can reserve up to ${RESERVATIONS_PER_EMAIL} wishes from one list`)
  }

  const cancelToken = generateOpaqueToken()
  // reservation: null in the filter: if two guests confirm at once, only one update matches
  const reserved = await Item.findOneAndUpdate(
    { _id: item._id, reservation: null },
    { $set: { reservation: { email: request.email, reservedAt: new Date(), cancelTokenHash: hashToken(cancelToken) } } },
    { returnDocument: 'after' },
  ).lean()
  if (!reserved) {
    await releaseQuota(wishlist._id, request.email)
    throw takenError()
  }

  sendLater({
    to: request.email,
    ...reservedEmail({
      title: reserved.title,
      ownerNickname: owner.nickname,
      url: reserved.url ?? null,
      cancelLink: `${env.CLIENT_URL}/reservations/cancel?token=${encodeURIComponent(cancelToken)}`,
      wishlistLink: wishlistLink(wishlist.shareSlug),
    }),
  }, 'reservation confirmed')

  return result
}

/** Step 3. The cancel link never expires; it works once. */
export const cancelReservation = async (token: string): Promise<ReservationResult> => {
  const item = await Item.findOneAndUpdate(
    { 'reservation.cancelTokenHash': hashToken(token) },
    { $set: { reservation: null } },
    { returnDocument: 'before' },
  ).lean()
  if (!item?.reservation) {
    throw new AppError(400, 'This reservation was already cancelled')
  }
  await releaseQuota(item.wishlistId, item.reservation.email)

  const wishlist = await Wishlist.findById(item.wishlistId).select('shareSlug ownerId').lean()
  const owner = wishlist && await User.findById(wishlist.ownerId).select('nickname').lean()
  return { itemTitle: item.title, ownerNickname: owner?.nickname ?? '', shareSlug: wishlist?.shareSlug ?? '' }
}

/** Owner removed a wish: its pending requests can never be confirmed */
export const deleteRequestsForItem = async (itemId: Types.ObjectId | string) => {
  await ReservationRequest.deleteMany({ itemId })
}

/**
 * Account deletion, called BEFORE the items go: collects who has reservations (one email per guest,
 * listing their wishes), deletes requests and quotas, and returns a function that sends the emails
 * once everything is deleted.
 */
export const clearReservationsForOwner = async (ownerId: Types.ObjectId, ownerNickname: string) => {
  const wishlistIds = (await Wishlist.find({ ownerId }).select('_id').lean()).map(w => w._id)
  const reserved = await Item.find({ ownerId, reservation: { $ne: null } }).select('title reservation').lean()

  const titlesByEmail = new Map<string, string[]>()
  for (const item of reserved) {
    if (!item.reservation) continue
    titlesByEmail.set(item.reservation.email, [...(titlesByEmail.get(item.reservation.email) ?? []), item.title])
  }

  await ReservationRequest.deleteMany({ wishlistId: { $in: wishlistIds } })
  await ReservationQuota.deleteMany({ wishlistId: { $in: wishlistIds } })

  return () => {
    for (const [email, titles] of titlesByEmail) {
      sendLater({ to: email, ...wishlistDeletedEmail({ ownerNickname, titles }) }, 'wishlist deleted')
    }
  }
}
