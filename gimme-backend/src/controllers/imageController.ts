import type { Request, Response } from 'express'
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
