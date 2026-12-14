import express from 'express'
import { requestReservation } from '../controllers/reservationController.js'
import { getSharedWishlist, getSharePreviewImage } from '../controllers/shareController.js'
import { limiter } from '../middleware/rateLimit.js'
import { optionalUser } from '../middleware/requireUser.js'
import { validateBody } from '../middleware/validate.js'
import { reserveSchema } from '../validation/reservationSchemas.js'

const router = express.Router()

// Generous for real guests, makes guessing share links pointless
const shareLimiter = limiter(1, 60)

router.get('/:slug', shareLimiter, getSharedWishlist)
router.get('/:slug/preview.jpg', shareLimiter, getSharePreviewImage)
// Each request sends an email: one person can't flood someone's inbox. optionalUser: a logged-in owner is refused.
router.post('/:slug/items/:itemId/reservation', limiter(60, 10), optionalUser, validateBody(reserveSchema), requestReservation)

export default router
