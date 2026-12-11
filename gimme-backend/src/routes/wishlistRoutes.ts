import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { createItem, deleteItem, linkPreview, listItems, reorderItems, updateItem } from '../controllers/itemController.js'
import { getMyWishlist } from '../controllers/wishlistController.js'
import { tooManyRequests } from '../middleware/errorHandler.js'
import { itemBody } from '../middleware/itemBody.js'
import { requireUser } from '../middleware/requireUser.js'
import { validateBody } from '../middleware/validate.js'
import { createItemSchema, deleteItemSchema, linkPreviewSchema, reorderItemsSchema, updateItemSchema } from '../validation/itemSchemas.js'

const router = express.Router()

// Each preview makes the server open someone else's page: plenty for filling in wishes, not for crawling
const linkPreviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  // Runs after requireUser: counted per account
  keyGenerator: req => `user:${req.user!.id}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
})

// Logged-in user's own wishlist
router.get('/me', requireUser, getMyWishlist)

// Its items (JSON, or multipart with a `data` JSON part + optional `image` file)
router.get('/me/items', requireUser, listItems)
router.post('/me/items', requireUser, itemBody(createItemSchema), createItem)
// Drag-and-drop: { ids } = every active wish in the new order (before /:itemId routes)
router.put('/me/items/order', requireUser, validateBody(reorderItemsSchema), reorderItems)
// Shop link typed into the wish form → { imageUrl, title, price } read from that page (each may be null)
router.post('/me/items/link-preview', requireUser, linkPreviewLimiter, validateBody(linkPreviewSchema), linkPreview)
router.patch('/me/items/:itemId', requireUser, itemBody(updateItemSchema), updateItem)
// Optional JSON body { reason: 'gifted' | 'changed_mind' }, required for a reserved wish
router.delete('/me/items/:itemId', requireUser, validateBody(deleteItemSchema), deleteItem)

export default router
