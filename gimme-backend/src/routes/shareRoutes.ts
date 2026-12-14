import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { requestReservation } from '../controllers/reservationController.js'
import { getSharedWishlist, getSharePreviewImage } from '../controllers/shareController.js'
import { tooManyRequests } from '../middleware/errorHandler.js'
import { optionalUser } from '../middleware/optionalUser.js'
import { validateBody } from '../middleware/validate.js'
import { reserveSchema } from '../validation/reservationSchemas.js'

const router = express.Router()

// Generous for real guests, but makes guessing share links pointless
const shareLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
})

// Each request sends an email: keeps one person from flooding someone's inbox
const reserveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
})

// Public: guests reach a wishlist only through its share link
router.get('/:slug', shareLimiter, getSharedWishlist)
// The picture messengers show for the link (og:image on the /share/:slug page, see config/frontend.ts)
router.get('/:slug/preview.jpg', shareLimiter, getSharePreviewImage)
// Guest asks to reserve a wish → "confirm" email (optionalUser: a logged-in owner is refused)
router.post('/:slug/items/:itemId/reservation', reserveLimiter, optionalUser, validateBody(reserveSchema), requestReservation)

export default router
