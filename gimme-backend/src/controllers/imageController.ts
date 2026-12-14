import type { Request, Response } from 'express'
import { isValidObjectId } from 'mongoose'
import * as imageService from '../services/imageService.js'

/** A changed photo always gets a new id, so a photo's address never changes content */
export const sendImage = (res: Response, type: string, data: Buffer, cache = 'public, max-age=31536000, immutable') => {
  res.type(type).set('Cache-Control', cache).send(data)
}

/** Public: the share page shows photos too. Ids are random and never listed. */
export const getImage = async (req: Request, res: Response) => {
  const { contentType, data } = await imageService.getImage(String(req.params.id))
  sendImage(res, contentType, data)
}

/** The email-sized JPEG, for emails sent through Brevo */
export const getEmailImage = async (req: Request, res: Response) => {
  const id = String(req.params.id)
  const data = isValidObjectId(id) && await imageService.getEmailPhoto(id)
  if (!data) {
    throw imageService.imageNotFound()
  }
  sendImage(res, 'image/jpeg', data)
}
