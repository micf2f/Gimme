import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { requestReservation } from '../controllers/reservationController.js'
import { getSharedWishlist } from '../controllers/shareController.js'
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
  message: { message: 'Too many requests, try again later' },
})

// Each request sends an email: keeps one person from flooding someone's inbox
const reserveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many reservation requests, try again later' },
})

// Public: guests reach a wishlist only through its share link
router.get('/:slug', shareLimiter, getSharedWishlist)
// Guest asks to reserve a wish → "confirm" email (optionalUser: a logged-in owner is refused)
router.post('/:slug/items/:itemId/reservation', reserveLimiter, optionalUser, validateBody(reserveSchema), requestReservation)

export default router
