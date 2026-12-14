import type { Request, Response } from 'express'
import { currentUserId } from '../middleware/requireUser.js'
import * as wishlistService from '../services/wishlistService.js'

export const getMyWishlist = async (req: Request, res: Response) => {
  res.json({ data: await wishlistService.getMyWishlist(currentUserId(req)) })
}
