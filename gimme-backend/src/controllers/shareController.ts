import type { Request, Response } from 'express'
import { shareCardJpeg } from '../og/shareCard.js'
import * as shareService from '../services/shareService.js'

export const getSharedWishlist = async (req: Request, res: Response) => {
  const wishlist = await shareService.getSharedWishlist(String(req.params.slug))
  // Reservations change: always ask the server
  res.set('Cache-Control', 'no-store')
  res.status(200).json({ data: wishlist })
}

/** The link's preview picture for messengers. Its address carries a version (`?v=`), so a day's cache is safe */
export const getSharePreviewImage = async (req: Request, res: Response) => {
  const { nickname, theme, language } = await shareService.getSharePreview(String(req.params.slug))
  const jpeg = await shareCardJpeg(nickname, theme, language)
  res.set('Cache-Control', 'public, max-age=86400').type('jpeg').send(jpeg)
}
