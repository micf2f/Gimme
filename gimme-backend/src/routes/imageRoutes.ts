import express from 'express'
import { getEmailImage, getImage } from '../controllers/imageController.js'

const router = express.Router()

router.get('/:id', getImage)
// JPEG copy for emails sent through Brevo (it can't attach the photo inside the email)
router.get('/:id/email.jpg', getEmailImage)

export default router
