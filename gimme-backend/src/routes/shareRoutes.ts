import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { getSharedWishlist } from '../controllers/shareController.js'

const router = express.Router()

// Generous for real guests, but makes guessing share links pointless
const shareLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests, try again later' },
})

// Public: guests reach a wishlist only through its share link
router.get('/:slug', shareLimiter, getSharedWishlist)

export default router
