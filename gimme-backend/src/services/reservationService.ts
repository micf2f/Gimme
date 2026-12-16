import type { Types } from 'mongoose'
import { env } from '../config/env.js'
import { languageOf } from '../config/languages.js'
import { RESERVATION_CONFIRM_TTL_MS, RESERVATIONS_PER_EMAIL } from '../config/limits.js'
import type { ThemeId } from '../config/themes.js'
import { AppError, linkExpiredError } from '../errors/AppError.js'
import { emailPhotoUrl, mailer, sendInBackground } from '../mail/mailer.js'
import { reservationCancelledOwnerEmail, wishReservedOwnerEmail } from '../mail/templates/ownerNotifications.js'
import {
  confirmReservationEmail,
  reservedEmail,
  wishlistDeletedEmail,
  wishRemovedEmail,
  wishUpdatedEmail,
} from '../mail/templates/reservation.js'
import type { WishPart } from '../mail/templates/themedLayout.js'
import { Item, type ItemDoc } from '../models/item.js'
import { ReservationQuota } from '../models/reservationQuota.js'
import { ReservationRequest } from '../models/reservationRequest.js'
import { User } from '../models/user.js'
import { Wishlist } from '../models/wishlist.js'
import { formatPrice } from '../utils/price.js'
import { generateOpaqueToken, hashToken } from '../utils/tokens.js'
import { getEmailPhoto } from './imageService.js'
import { findWishlistBySlug, ownerLook, wishlistNotFound } from './shareService.js'

/**
 * Guest reservations, no guest accounts:
 * 1. request: guest enters an email → "confirm" email; nothing is held yet
 * 2. confirm: first confirm wins → the wish is reserved → "reserved for you" email with a cancel link
 * 3. cancel: the cancel link frees the wish
 * The owner never learns who reserved (DTOs only have `isReserved`) and can't reserve their own wishes.
 */

const ownListError = () => new AppError(403, 'ownWish', 'You can’t reserve wishes from your own list')
const takenError = () => new AppError(409, 'alreadyReserved', 'Someone has already reserved this wish')
const goneError = () => new AppError(404, 'wishGone', 'This wish is no longer on the list')
const alreadyCancelledError = () => new AppError(400, 'alreadyCancelled', 'This reservation was already cancelled')

const PHOTO_CID = 'wish-photo@gimme'

type EmailItem = Pick<ItemDoc, 'title' | 'imageId' | 'price' | 'url' | 'note'> & Partial<Pick<ItemDoc, 'altUrl'>>
type EmailOwner = { nickname: string, theme?: ThemeId | null, language?: string | null }

const shareLink = (slug: string) => `${env.CLIENT_URL}/share/${slug}`
const tokenLink = (page: string, token: string) => `${env.CLIENT_URL}${page}?token=${encodeURIComponent(token)}`

/**
 * The wish for a themed email. The photo travels inside the email (mail apps can't load it from localhost), or
 * as a link to its public JPEG where the mailer can't attach it (Brevo).
 */
const loadWishEmail = async (item: EmailItem, owner: EmailOwner) => {
  const language = languageOf(owner.language)
  const wish = (imageUrl: string | null) => ({
    title: item.title,
    ownerNickname: owner.nickname,
    theme: owner.theme ?? null,
    language,
    imageUrl,
    price: item.price ? formatPrice(item.price, language) : null,
    url: item.url ?? null,
    altUrl: item.altUrl ?? null,
    note: item.note ?? null,
  })
  if (!mailer.inlineImages) {
    return { wish: wish(item.imageId ? emailPhotoUrl(String(item.imageId)) : null), inlineImages: [] }
  }
  const photo = await getEmailPhoto(item.imageId)
  return {
    wish: wish(photo ? `cid:${PHOTO_CID}` : null),
    inlineImages: photo ? [{ cid: PHOTO_CID, filename: 'wish.jpg', contentType: 'image/jpeg', content: photo }] : [],
  }
}

/** The wishlist and its owner; null when either is gone */
const findList = async (wishlistId: Types.ObjectId) => {
  const wishlist = await Wishlist.findById(wishlistId).select('shareSlug ownerId').lean()
  const owner = wishlist && await User.findById(wishlist.ownerId)
    .select('email nickname theme language emailVerifiedAt notifyReservations').lean()
  return wishlist && owner ? { wishlist, owner } : null
}

/** What the confirm / cancel pages show: the wish, its list, and the list's look */
const resultFor = (
  item: Pick<ItemDoc, 'title'> & Partial<Pick<ItemDoc, 'archivedReason'>>,
  list: Awaited<ReturnType<typeof findList>>,
) => {
  const owner = ownerLook(list?.owner ?? { nickname: '' })
  return {
    itemTitle: item.title,
    ownerNickname: owner.nickname,
    shareSlug: list?.wishlist.shareSlug ?? '',
    theme: owner.theme,
    language: owner.language,
    // The owner already got this gift: nothing to cancel
    gifted: item.archivedReason === 'gifted',
  }
}

/** Only when the owner turned notifications on AND confirmed their email. Never says who. */
const notifyOwner = (item: EmailItem & Pick<ItemDoc, 'wishlistId'>, kind: 'reserved' | 'cancelled') => {
  sendInBackground(async () => {
    const list = await findList(item.wishlistId)
    if (!list?.owner.notifyReservations || !list.owner.emailVerifiedAt) return null
    const { wish, inlineImages } = await loadWishEmail(item, list.owner)
    const template = kind === 'reserved' ? wishReservedOwnerEmail : reservationCancelledOwnerEmail
    return { to: list.owner.email, ...template({ ...wish, wishlistLink: `${env.CLIENT_URL}/wishlist` }), inlineImages }
  }, `owner ${kind}`)
}

/** Takes one of the guest's 3 slots in this wishlist, atomically. false = limit reached. */
const takeQuota = async (wishlistId: Types.ObjectId, email: string): Promise<boolean> => {
  try {
    // At the limit the filter matches nothing, so the upsert tries to insert a second {wishlistId, email}
    // and hits the unique index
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

/** Step 1. The same answer for every free wish, so it can't be used to probe emails. */
export const requestReservation = async (slug: string, itemId: string, email: string, viewerId?: string) => {
  const wishlist = await findWishlistBySlug(slug)
  const item = await Item.findOne({ _id: itemId, wishlistId: wishlist._id, archivedAt: null }).lean()
  if (!item) {
    throw goneError()
  }
  const owner = await User.findById(wishlist.ownerId).select('email nickname theme language').lean()
  if (!owner) {
    throw wishlistNotFound()
  }
  // Logged in as the owner, or the owner's email typed (user's choice: no confirm email to themselves)
  if ((viewerId && wishlist.ownerId.equals(viewerId)) || owner.email === email) {
    throw ownListError()
  }
  if (item.reservation) {
    throw takenError()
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

  sendInBackground(async () => {
    const { wish, inlineImages } = await loadWishEmail(item, owner)
    return { to: email, ...confirmReservationEmail({ ...wish, link: tokenLink('/reservations/confirm', token) }), inlineImages }
  }, 'reservation confirm')
}

/** Step 2. Only the mailbox owner gets here, so the answers can be specific. */
export const confirmReservation = async (token: string) => {
  const request = await ReservationRequest.findOneAndDelete({ tokenHash: hashToken(token) }).lean()
  if (!request || request.expiresAt.getTime() < Date.now()) {
    throw linkExpiredError()
  }
  const item = await Item.findOne({ _id: request.itemId, archivedAt: null }).lean()
  const list = item && await findList(item.wishlistId)
  if (!item || !list) {
    throw goneError()
  }
  if (list.owner.email === request.email) {
    throw ownListError()
  }
  if (item.reservation) {
    throw item.reservation.email === request.email
      ? new AppError(409, 'alreadyReservedByYou', 'You’ve already reserved this wish')
      : takenError()
  }
  if (!(await takeQuota(list.wishlist._id, request.email))) {
    throw new AppError(409, 'reservationLimit', `You can reserve up to ${RESERVATIONS_PER_EMAIL} wishes from one list`, { max: RESERVATIONS_PER_EMAIL })
  }

  const cancelToken = generateOpaqueToken()
  // reservation: null in the filter: when two guests confirm at once, only one update matches
  const reserved = await Item.findOneAndUpdate(
    { _id: item._id, reservation: null, archivedAt: null },
    { $set: { reservation: { email: request.email, reservedAt: new Date(), cancelTokenHash: hashToken(cancelToken) } } },
    { returnDocument: 'after' },
  ).lean()
  if (!reserved) {
    await releaseQuota(list.wishlist._id, request.email)
    throw takenError()
  }

  sendInBackground(async () => {
    const { wish, inlineImages } = await loadWishEmail(reserved, list.owner)
    return {
      to: request.email,
      ...reservedEmail({
        ...wish,
        cancelLink: tokenLink('/reservations/cancel', cancelToken),
        wishlistLink: shareLink(list.wishlist.shareSlug),
      }),
      inlineImages,
    }
  }, 'reservation confirmed')
  notifyOwner(reserved, 'reserved')

  return resultFor(item, list)
}

/** Step 3. The cancel link never expires and works once. A gifted (archived) wish can't be cancelled. */
export const cancelReservation = async (token: string) => {
  const tokenHash = hashToken(token)
  const item = await Item.findOneAndUpdate(
    { 'reservation.cancelTokenHash': tokenHash, 'archivedAt': null },
    { $set: { reservation: null } },
    { returnDocument: 'before' },
  ).lean()
  if (!item?.reservation) {
    if (await Item.exists({ 'reservation.cancelTokenHash': tokenHash, 'archivedReason': 'gifted' })) {
      throw new AppError(409, 'alreadyGifted', 'This wish has already been gifted, so there’s nothing to cancel')
    }
    throw alreadyCancelledError()
  }
  await releaseQuota(item.wishlistId, item.reservation.email)
  notifyOwner(item, 'cancelled')
  return resultFor(item, await findList(item.wishlistId))
}

/** Read-only, for the cancel page before the click: a mail scanner opening it changes nothing */
export const describeCancelLink = async (token: string) => {
  const item = await Item.findOne({ 'reservation.cancelTokenHash': hashToken(token) })
    .select('title wishlistId archivedReason').lean()
  if (!item) {
    throw alreadyCancelledError()
  }
  return resultFor(item, await findList(item.wishlistId))
}

/** A wish leaves the list (archived or deleted): its pending requests die, the guest's slot comes back */
export const endReservations = async (item: Pick<ItemDoc, '_id' | 'wishlistId' | 'reservation'>) => {
  await ReservationRequest.deleteMany({ itemId: item._id })
  if (item.reservation) {
    await releaseQuota(item.wishlistId, item.reservation.email)
  }
}

/**
 * Account deletion, called BEFORE the items go: collects who has reservations, deletes requests and quotas,
 * and returns a function that emails each guest once ("this wishlist was deleted") after everything is gone.
 */
export const clearReservationsForOwner = async (ownerId: Types.ObjectId, ownerNickname: string, language: string | null | undefined) => {
  const wishlistIds = (await Wishlist.find({ ownerId }).select('_id').lean()).map(w => w._id)
  // Gifted (archived) wishes are done: nothing to tell their guests
  const reserved = await Item.find({ ownerId, reservation: { $ne: null }, archivedAt: null }).select('title reservation').lean()

  const titlesByEmail = new Map<string, string[]>()
  for (const { title, reservation } of reserved) {
    if (reservation) titlesByEmail.set(reservation.email, [...(titlesByEmail.get(reservation.email) ?? []), title])
  }

  await ReservationRequest.deleteMany({ wishlistId: { $in: wishlistIds } })
  await ReservationQuota.deleteMany({ wishlistId: { $in: wishlistIds } })

  return () => {
    for (const [email, titles] of titlesByEmail) {
      sendInBackground(() => ({ to: email, ...wishlistDeletedEmail(languageOf(language), { ownerNickname, titles }) }), 'wishlist deleted')
    }
  }
}

/** The owner edited a reserved wish (`item` = after the edit): its guest gets the new card, changes marked */
export const notifyGuestWishUpdated = (item: EmailItem & Pick<ItemDoc, 'wishlistId' | 'reservation'>, changed: WishPart[]) => {
  const email = item.reservation?.email
  if (!email || changed.length === 0) return
  sendInBackground(async () => {
    const list = await findList(item.wishlistId)
    if (!list) return null
    const { wish, inlineImages } = await loadWishEmail(item, list.owner)
    return { to: email, ...wishUpdatedEmail({ ...wish, changedParts: changed, wishlistLink: shareLink(list.wishlist.shareSlug) }), inlineImages }
  }, 'wish updated')
}

/**
 * The owner removed a reserved wish ("changed my mind"). Reads the photo NOW (before it's deleted with the wish)
 * and returns the sender. Never throws: a failed email mustn't undo a delete.
 */
export const prepareGuestWishRemoved = async (item: EmailItem & Pick<ItemDoc, 'wishlistId' | 'reservation'>) => {
  const email = item.reservation?.email
  try {
    const list = email && await findList(item.wishlistId)
    if (!email || !list) return () => {}
    // A photo link would break once the photo is deleted: link-only mailers show the theme symbol
    const { wish, inlineImages } = await loadWishEmail(mailer.inlineImages ? item : { ...item, imageId: null }, list.owner)
    const message = { to: email, ...wishRemovedEmail({ ...wish, wishlistLink: shareLink(list.wishlist.shareSlug) }), inlineImages }
    return () => sendInBackground(() => message, 'wish removed')
  } catch (error) {
    console.error('Failed to prepare the "wish removed" email:', error)
    return () => {}
  }
}
