import express from 'express'
import { getMyWishlist } from '../controllers/wishlistController.js'
import { requireUser } from '../middleware/requireUser.js'

const router = express.Router()

// Logged-in user's own wishlist
router.get('/me', requireUser, getMyWishlist)

export default router
