import type { Types } from 'mongoose'
import { env } from '../config/env.js'
import { RESERVATION_CONFIRM_TTL_MS, RESERVATIONS_PER_EMAIL } from '../config/limits.js'
import { AppError } from '../errors/AppError.js'
import { emailPhotoUrl, mailer, type MailMessage } from '../mail/mailer.js'
import { reservationCancelledOwnerEmail, wishReservedOwnerEmail } from '../mail/templates/ownerNotifications.js'
import {
  confirmReservationEmail,
  reservedEmail,
  wishlistDeletedEmail,
  wishRemovedEmail,
  wishUpdatedEmail,
} from '../mail/templates/reservation.js'
import type { WishPart } from '../mail/templates/themedLayout.js'
import { type LanguageId, languageOf } from '../config/languages.js'
import { DEFAULT_THEME, type ThemeId } from '../config/themes.js'
import { Item, type ItemDoc } from '../models/item.js'
import { ReservationQuota } from '../models/reservationQuota.js'
import { ReservationRequest } from '../models/reservationRequest.js'
import { User } from '../models/user.js'
import { Wishlist } from '../models/wishlist.js'
import { formatPrice } from '../utils/price.js'
import { generateOpaqueToken, hashToken } from '../utils/tokens.js'
import { getEmailPhoto } from './imageService.js'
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
  /** The wishlist's theme: the confirm / cancel pages look like the list (and the email) */
  theme: ThemeId
  /** The owner's language: the pages are shown in it, like the emails */
  language: LanguageId
  /** Cancel link only: the owner already got this gift (the wish is in their archive), nothing to cancel */
  gifted: boolean
}

const ownListError = () => new AppError(403, 'ownWish', 'You can’t reserve wishes from your own list')
const takenError = () => new AppError(409, 'alreadyReserved', 'Someone has already reserved this wish')
const goneError = () => new AppError(404, 'wishGone', 'This wish is no longer on the list')
const giftedError = () => new AppError(409, 'alreadyGifted', 'This wish has already been gifted, so there’s nothing to cancel')

const wishlistLink = (slug: string) => `${env.CLIENT_URL}/share/${slug}`

const PHOTO_CID = 'wish-photo@gimme'

type WishEmail = {
  wish: ReturnType<typeof wishForEmail>
  inlineImages: NonNullable<MailMessage['inlineImages']>
}

/** What the themed emails show about a wish (same info as its card on the wishlist) */
type EmailItem = Pick<ItemDoc, 'title' | 'imageId' | 'price' | 'url' | 'note'> & Partial<Pick<ItemDoc, 'altUrl'>>

/** What an email needs to know about the wishlist's owner (their look and language) */
type EmailOwner = { nickname: string, theme?: ThemeId | null, language?: string | null }

const wishForEmail = (
  item: Omit<EmailItem, 'imageId'>,
  owner: EmailOwner,
  imageUrl: string | null,
) => ({
  title: item.title,
  ownerNickname: owner.nickname,
  theme: owner.theme ?? null,
  language: languageOf(owner.language),
  imageUrl,
  price: item.price ? formatPrice(item.price, languageOf(owner.language)) : null,
  url: item.url ?? null,
  altUrl: item.altUrl ?? null,
  note: item.note ?? null,
})

/** The wish for an email, with its photo attached (or the theme symbol if the photo can't be read) */
const loadWishEmail = async (
  item: EmailItem,
  owner: EmailOwner,
): Promise<WishEmail> => {
  // Brevo can't send attached photos: the email links to the public JPEG copy instead
  if (!mailer.inlineImages) {
    const url = item.imageId ? emailPhotoUrl(String(item.imageId)) : null
    return { wish: wishForEmail(item, owner, url), inlineImages: [] }
  }
  // The photo travels inside the email: mail apps can't load it from a localhost / private API
  const photo = await getEmailPhoto(item.imageId)
  return {
    wish: wishForEmail(item, owner, photo ? `cid:${PHOTO_CID}` : null),
    inlineImages: photo ? [{ cid: PHOTO_CID, filename: 'wish.jpg', contentType: 'image/jpeg', content: photo }] : [],
  }
}

/**
 * Not awaited by callers that must answer the same way whatever happens; failures only go to the log.
 * Takes a builder so slow parts (the photo) happen after the response, too.
 */
const sendLater = (build: () => Promise<MailMessage | null> | MailMessage | null, what: string) => {
  Promise.resolve()
    .then(build)
    .then(message => message && mailer.send(message))
    .catch(error => console.error(`Failed to send ${what} email:`, error))
}

/**
 * Tells the owner a wish was reserved / its reservation cancelled, if they turned notifications on AND
 * confirmed their email. Never says who. Not awaited.
 */
const notifyOwner = (
  item: EmailItem & Pick<ItemDoc, 'wishlistId'>,
  kind: 'reserved' | 'cancelled',
) => {
  sendLater(async () => {
    const wishlist = await Wishlist.findById(item.wishlistId).select('ownerId').lean()
    const owner = wishlist && await User.findById(wishlist.ownerId)
      .select('email nickname theme language emailVerifiedAt notifyReservations').lean()
    if (!owner?.notifyReservations || !owner.emailVerifiedAt) return null

    const { wish, inlineImages } = await loadWishEmail(item, owner)
    const template = kind === 'reserved' ? wishReservedOwnerEmail : reservationCancelledOwnerEmail
    return {
      to: owner.email,
      ...template({ ...wish, wishlistLink: `${env.CLIENT_URL}/wishlist` }),
      inlineImages,
    }
  }, `owner ${kind}`)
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
  const item = await Item.findOne({ _id: itemId, wishlistId: wishlist._id, archivedAt: null }).lean()
  if (!item) {
    throw goneError()
  }
  // The owner looking at their own share link while logged in. (Their email is checked on confirm,
  // so this answer never tells a stranger whose email it is.)
  if (viewerId && wishlist.ownerId.equals(viewerId)) {
    throw ownListError()
  }
  if (item.reservation) {
    throw takenError()
  }

  const owner = await User.findById(wishlist.ownerId).select('nickname theme language').lean()
  if (!owner) {
    throw new AppError(404, 'wishlistNotFound', 'Wishlist not found')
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

  sendLater(async () => {
    const { wish, inlineImages } = await loadWishEmail(item, owner)
    return {
      to: email,
      ...confirmReservationEmail({
        ...wish,
        link: `${env.CLIENT_URL}/reservations/confirm?token=${encodeURIComponent(token)}`,
      }),
      inlineImages,
    }
  }, 'reservation confirm')
}

/** Step 2. Only the mailbox owner gets here, so the answers can be specific. */
export const confirmReservation = async (token: string): Promise<ReservationResult> => {
  const request = await ReservationRequest.findOneAndDelete({ tokenHash: hashToken(token) }).lean()
  if (!request || request.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'linkExpired', 'This link has expired or was already used')
  }

  const item = await Item.findOne({ _id: request.itemId, archivedAt: null }).lean()
  const wishlist = item && await Wishlist.findById(item.wishlistId).lean()
  const owner = wishlist && await User.findById(wishlist.ownerId).select('email nickname theme language').lean()
  if (!item || !wishlist || !owner) {
    throw goneError()
  }
  const result: ReservationResult = {
    itemTitle: item.title,
    ownerNickname: owner.nickname,
    shareSlug: wishlist.shareSlug,
    theme: owner.theme ?? DEFAULT_THEME,
    language: languageOf(owner.language),
    gifted: false,
  }

  if (owner.email === request.email) {
    throw ownListError()
  }
  if (item.reservation) {
    throw item.reservation.email === request.email
      ? new AppError(409, 'alreadyReservedByYou', 'You’ve already reserved this wish')
      : takenError()
  }
  if (!(await takeQuota(wishlist._id, request.email))) {
    throw new AppError(409, 'reservationLimit', `You can reserve up to ${RESERVATIONS_PER_EMAIL} wishes from one list`, { max: RESERVATIONS_PER_EMAIL })
  }

  const cancelToken = generateOpaqueToken()
  // reservation: null in the filter: if two guests confirm at once, only one update matches
  const reserved = await Item.findOneAndUpdate(
    { _id: item._id, reservation: null, archivedAt: null },
    { $set: { reservation: { email: request.email, reservedAt: new Date(), cancelTokenHash: hashToken(cancelToken) } } },
    { returnDocument: 'after' },
  ).lean()
  if (!reserved) {
    await releaseQuota(wishlist._id, request.email)
    throw takenError()
  }

  sendLater(async () => {
    const { wish, inlineImages } = await loadWishEmail(reserved, owner)
    return {
      to: request.email,
      ...reservedEmail({
        ...wish,
        cancelLink: `${env.CLIENT_URL}/reservations/cancel?token=${encodeURIComponent(cancelToken)}`,
        wishlistLink: wishlistLink(wishlist.shareSlug),
      }),
      inlineImages,
    }
  }, 'reservation confirmed')
  notifyOwner(reserved, 'reserved')

  return result
}

/** Step 3. The cancel link never expires; it works once. A gifted (archived) wish can't be cancelled. */
export const cancelReservation = async (token: string): Promise<ReservationResult> => {
  const tokenHash = hashToken(token)
  const item = await Item.findOneAndUpdate(
    { 'reservation.cancelTokenHash': tokenHash, 'archivedAt': null },
    { $set: { reservation: null } },
    { returnDocument: 'before' },
  ).lean()
  if (!item?.reservation) {
    if (await Item.exists({ 'reservation.cancelTokenHash': tokenHash, 'archivedReason': 'gifted' })) {
      throw giftedError()
    }
    throw new AppError(400, 'alreadyCancelled', 'This reservation was already cancelled')
  }
  await releaseQuota(item.wishlistId, item.reservation.email)
  notifyOwner(item, 'cancelled')

  return describeItem(item)
}

/** What the result pages show about a wish's list */
const describeItem = async (
  item: Pick<ItemDoc, 'title' | 'wishlistId'> & Partial<Pick<ItemDoc, 'archivedReason'>>,
): Promise<ReservationResult> => {
  const wishlist = await Wishlist.findById(item.wishlistId).select('shareSlug ownerId').lean()
  const owner = wishlist && await User.findById(wishlist.ownerId).select('nickname theme language').lean()
  return {
    itemTitle: item.title,
    ownerNickname: owner?.nickname ?? '',
    shareSlug: wishlist?.shareSlug ?? '',
    theme: owner?.theme ?? DEFAULT_THEME,
    language: languageOf(owner?.language),
    gifted: item.archivedReason === 'gifted',
  }
}

/**
 * Read-only look at a cancel link, so the cancel page can show the wish (in its list's theme) before the
 * guest clicks. Changes nothing, so a mail scanner reaching it is harmless.
 */
export const describeCancelLink = async (token: string): Promise<ReservationResult> => {
  const item = await Item.findOne({ 'reservation.cancelTokenHash': hashToken(token) })
    .select('title wishlistId archivedReason').lean()
  if (!item) {
    throw new AppError(400, 'alreadyCancelled', 'This reservation was already cancelled')
  }
  return describeItem(item)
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
export const clearReservationsForOwner = async (ownerId: Types.ObjectId, ownerNickname: string, language: LanguageId) => {
  const wishlistIds = (await Wishlist.find({ ownerId }).select('_id').lean()).map(w => w._id)
  // Gifted (archived) wishes are done: nothing to tell their guests
  const reserved = await Item.find({ ownerId, reservation: { $ne: null }, archivedAt: null }).select('title reservation').lean()

  const titlesByEmail = new Map<string, string[]>()
  for (const item of reserved) {
    if (!item.reservation) continue
    titlesByEmail.set(item.reservation.email, [...(titlesByEmail.get(item.reservation.email) ?? []), item.title])
  }

  await ReservationRequest.deleteMany({ wishlistId: { $in: wishlistIds } })
  await ReservationQuota.deleteMany({ wishlistId: { $in: wishlistIds } })

  return () => {
    for (const [email, titles] of titlesByEmail) {
      sendLater(() => ({ to: email, ...wishlistDeletedEmail(language, { ownerNickname, titles }) }), 'wishlist deleted')
    }
  }
}

/** The guest's slot in this wishlist comes back when the owner removes or archives a reserved wish */
export const releaseReservation = async (item: Pick<ItemDoc, 'wishlistId' | 'reservation'>) => {
  if (item.reservation) {
    await releaseQuota(item.wishlistId, item.reservation.email)
  }
}

const listLinkFor = async (wishlistId: Types.ObjectId) => {
  const wishlist = await Wishlist.findById(wishlistId).select('shareSlug ownerId').lean()
  const owner = wishlist && await User.findById(wishlist.ownerId).select('nickname theme language').lean()
  return wishlist && owner ? { link: wishlistLink(wishlist.shareSlug), owner } : null
}

/**
 * The owner edited a reserved wish: its guest gets the new card with the changed parts marked.
 * `item` is the wish after the edit. Not awaited.
 */
export const notifyGuestWishUpdated = (item: EmailItem & Pick<ItemDoc, 'wishlistId' | 'reservation'>, changed: WishPart[]) => {
  const email = item.reservation?.email
  if (!email || changed.length === 0) return
  sendLater(async () => {
    const list = await listLinkFor(item.wishlistId)
    if (!list) return null
    const { wish, inlineImages } = await loadWishEmail(item, list.owner)
    return { to: email, ...wishUpdatedEmail({ ...wish, changedParts: changed, wishlistLink: list.link }), inlineImages }
  }, 'wish updated')
}

/**
 * The owner removed a reserved wish ("changed my mind"). Reads the photo NOW (call it before the photo is
 * deleted) and returns a function that sends the email. Never throws: a failed email mustn't undo a delete.
 */
export const prepareGuestWishRemoved = async (item: EmailItem & Pick<ItemDoc, 'wishlistId' | 'reservation'>) => {
  const email = item.reservation?.email
  try {
    const list = email ? await listLinkFor(item.wishlistId) : null
    if (!email || !list) return () => {}
    // A photo link would break: the photo is deleted with the wish, so link-only mailers show the theme symbol
    const photoItem = mailer.inlineImages ? item : { ...item, imageId: null }
    const { wish, inlineImages } = await loadWishEmail(photoItem, list.owner)
    const message = { to: email, ...wishRemovedEmail({ ...wish, wishlistLink: list.link }), inlineImages }
    return () => sendLater(() => message, 'wish removed')
  } catch (error) {
    console.error('Failed to prepare the "wish removed" email:', error)
    return () => {}
  }
}
