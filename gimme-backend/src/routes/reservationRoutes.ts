import express from 'express'
import { cancelReservation, confirmReservation, describeCancelLink } from '../controllers/reservationController.js'
import { limiter } from '../middleware/rateLimit.js'
import { validateBody } from '../middleware/validate.js'
import { tokenSchema } from '../validation/userSchemas.js'

const router = express.Router()

// Tokens are long and random: this only stops brute force
const tokenLimiter = limiter(15, 30)

// POST, not GET: mail scanners open the links in emails, the frontend page sends these
router.post('/confirm', tokenLimiter, validateBody(tokenSchema), confirmReservation)
router.post('/cancel/info', tokenLimiter, validateBody(tokenSchema), describeCancelLink)
router.post('/cancel', tokenLimiter, validateBody(tokenSchema), cancelReservation)

export default router
