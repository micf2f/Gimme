import express from 'express'
import { createItem, deleteItem, linkPreview, listItems, reorderItems, updateItem } from '../controllers/itemController.js'
import { getMyWishlist } from '../controllers/wishlistController.js'
import { itemBody } from '../middleware/itemBody.js'
import { limiter } from '../middleware/rateLimit.js'
import { requireUser } from '../middleware/requireUser.js'
import { validateBody } from '../middleware/validate.js'
import { createItemSchema, deleteItemSchema, linkPreviewSchema, reorderItemsSchema, updateItemSchema } from '../validation/itemSchemas.js'

const router = express.Router()

// Each preview opens someone else's page: plenty for filling in wishes, not for crawling. Per account.
const linkPreviewLimiter = limiter(15, 30, { keyGenerator: req => `user:${req.user!.id}` })

router.get('/me', requireUser, getMyWishlist)
router.get('/me/items', requireUser, listItems)
router.post('/me/items', requireUser, itemBody(createItemSchema), createItem)
// Before the /:itemId routes
router.put('/me/items/order', requireUser, validateBody(reorderItemsSchema), reorderItems)
router.post('/me/items/link-preview', requireUser, linkPreviewLimiter, validateBody(linkPreviewSchema), linkPreview)
router.patch('/me/items/:itemId', requireUser, itemBody(updateItemSchema), updateItem)
router.delete('/me/items/:itemId', requireUser, validateBody(deleteItemSchema), deleteItem)

export default router
