import type { Request, Response } from 'express'
import { currentUserId } from '../middleware/requireUser.js'
import * as itemService from '../services/itemService.js'
import { previewLink } from '../services/linkPreviewService.js'
import { personsCountry } from '../utils/country.js'

const itemId = (req: Request) => String(req.params.itemId)

export const listItems = async (req: Request, res: Response) => {
  res.json({ data: await itemService.listMyItems(currentUserId(req)) })
}

export const createItem = async (req: Request, res: Response) => {
  res.status(201).json({ data: await itemService.createItem(currentUserId(req), req.body, req.file?.buffer) })
}

export const updateItem = async (req: Request, res: Response) => {
  res.json({ data: await itemService.updateItem(currentUserId(req), itemId(req), req.body, req.file?.buffer) })
}

export const reorderItems = async (req: Request, res: Response) => {
  res.json({ data: await itemService.reorderItems(currentUserId(req), req.body) })
}

export const deleteItem = async (req: Request, res: Response) => {
  await itemService.deleteItem(currentUserId(req), itemId(req), req.body)
  res.status(204).end()
}

export const linkPreview = async (req: Request, res: Response) => {
  res.json({ data: await previewLink(req.body.url, personsCountry(req, req.body.timeZone)) })
}
