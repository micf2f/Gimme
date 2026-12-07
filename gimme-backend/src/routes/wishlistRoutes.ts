import express from 'express'
import { createItem, deleteItem, listItems, updateItem } from '../controllers/itemController.js'
import { getMyWishlist } from '../controllers/wishlistController.js'
import { itemBody } from '../middleware/itemBody.js'
import { requireUser } from '../middleware/requireUser.js'
import { validateBody } from '../middleware/validate.js'
import { createItemSchema, deleteItemSchema, updateItemSchema } from '../validation/itemSchemas.js'

const router = express.Router()

// Logged-in user's own wishlist
router.get('/me', requireUser, getMyWishlist)

// Its items (JSON, or multipart with a `data` JSON part + optional `image` file)
router.get('/me/items', requireUser, listItems)
router.post('/me/items', requireUser, itemBody(createItemSchema), createItem)
router.patch('/me/items/:itemId', requireUser, itemBody(updateItemSchema), updateItem)
// Optional JSON body { reason: 'gifted' | 'changed_mind' }, required for a reserved wish
router.delete('/me/items/:itemId', requireUser, validateBody(deleteItemSchema), deleteItem)

export default router
