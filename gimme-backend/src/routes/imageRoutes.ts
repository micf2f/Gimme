import express from 'express'
import { getEmailImage, getImage } from '../controllers/imageController.js'

const router = express.Router()

router.get('/:id', getImage)
router.get('/:id/email.jpg', getEmailImage)

export default router
