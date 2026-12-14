import type { Request, Response } from 'express'
import { shareCardJpeg } from '../og/shareCard.js'
import * as shareService from '../services/shareService.js'
import { sendImage } from './imageController.js'

export const getSharedWishlist = async (req: Request, res: Response) => {
  const wishlist = await shareService.getSharedWishlist(String(req.params.slug))
  // Reservations change: always ask the server
  res.set('Cache-Control', 'no-store').json({ data: wishlist })
}

/** The link's preview picture. Its address carries a version (`?v=`), so a day's cache is safe. */
export const getSharePreviewImage = async (req: Request, res: Response) => {
  const { nickname, theme, language } = await shareService.getSharePreview(String(req.params.slug))
  sendImage(res, 'image/jpeg', await shareCardJpeg(nickname, theme, language), 'public, max-age=86400')
}
