import type { Request, Response } from 'express'
import * as reservationService from '../services/reservationService.js'

export const requestReservation = async (req: Request, res: Response) => {
  await reservationService.requestReservation(String(req.params.slug), String(req.params.itemId), req.body.email, req.user?.id)
  res.status(202).json({ message: 'Check your email to confirm the reservation' })
}

export const confirmReservation = async (req: Request, res: Response) => {
  res.json({ data: await reservationService.confirmReservation(req.body.token) })
}

export const describeCancelLink = async (req: Request, res: Response) => {
  res.json({ data: await reservationService.describeCancelLink(req.body.token) })
}

export const cancelReservation = async (req: Request, res: Response) => {
  res.json({ data: await reservationService.cancelReservation(req.body.token) })
}
