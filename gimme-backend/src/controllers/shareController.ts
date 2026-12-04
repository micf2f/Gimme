import type { Request, Response } from 'express'
import * as shareService from '../services/shareService.js'

export const getSharedWishlist = async (req: Request, res: Response) => {
  const wishlist = await shareService.getSharedWishlist(String(req.params.slug))
  // Reservations change: always ask the server
  res.set('Cache-Control', 'no-store')
  res.status(200).json({ data: wishlist })
}
