import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { cancelReservation, confirmReservation, describeCancelLink } from '../controllers/reservationController.js'
import { tooManyRequests } from '../middleware/errorHandler.js'
import { validateBody } from '../middleware/validate.js'
import { reservationTokenSchema } from '../validation/reservationSchemas.js'

const router = express.Router()

// Links from emails: tokens are long and random, this only stops brute force
const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
})

// POST, not GET: mail scanners open links in emails, the frontend page sends these
router.post('/confirm', tokenLimiter, validateBody(reservationTokenSchema), confirmReservation)
// Read-only: what the cancel page shows before the click
router.post('/cancel/info', tokenLimiter, validateBody(reservationTokenSchema), describeCancelLink)
router.post('/cancel', tokenLimiter, validateBody(reservationTokenSchema), cancelReservation)

export default router
