import type { Request, Response } from 'express'
import * as wishlistService from '../services/wishlistService.js'

// requireUser runs before every handler here
const currentUserId = (req: Request) => req.user!.id

export const getMyWishlist = async (req: Request, res: Response) => {
  const wishlist = await wishlistService.getMyWishlist(currentUserId(req))
  res.status(200).json({ data: wishlist })
}
