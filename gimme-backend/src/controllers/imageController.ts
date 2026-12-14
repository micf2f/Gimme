import type { Request, Response } from 'express'
import { isValidObjectId } from 'mongoose'
import * as imageService from '../services/imageService.js'

/** Public: item photos are shown on the guest share page too. Ids are random ObjectIds, never listed. */
export const getImage = async (req: Request, res: Response) => {
  const { contentType, data } = await imageService.getImage(String(req.params.id))
  res
    .status(200)
    .type(contentType)
    // A changed photo always gets a new id, so this exact URL never changes content
    .set('Cache-Control', 'public, max-age=31536000, immutable')
    .set('X-Content-Type-Options', 'nosniff')
    .send(data)
}

/** Public, like the photo itself: the email-sized JPEG copy (`imageService.getEmailPhoto`) */
export const getEmailImage = async (req: Request, res: Response) => {
  const id = String(req.params.id)
  const data = isValidObjectId(id) ? await imageService.getEmailPhoto(id) : null
  if (!data) {
    res.status(404).json({ code: 'imageNotFound', message: 'Image not found' })
    return
  }
  res
    .status(200)
    .type('image/jpeg')
    .set('Cache-Control', 'public, max-age=31536000, immutable')
    .set('X-Content-Type-Options', 'nosniff')
    .send(data)
}
