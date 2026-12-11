import type { Request, Response } from 'express'
import * as itemService from '../services/itemService.js'
import { previewLink } from '../services/linkPreviewService.js'
import type { LinkPreviewInput } from '../validation/itemSchemas.js'

// requireUser runs before every handler here
const currentUserId = (req: Request) => req.user!.id
const itemId = (req: Request) => String(req.params.itemId)

export const listItems = async (req: Request, res: Response) => {
  const result = await itemService.listMyItems(currentUserId(req))
  res.status(200).json({ data: result })
}

export const createItem = async (req: Request, res: Response) => {
  const item = await itemService.createItem(currentUserId(req), req.body, req.file?.buffer)
  res.status(201).json({ data: item })
}

export const updateItem = async (req: Request, res: Response) => {
  const item = await itemService.updateItem(currentUserId(req), itemId(req), req.body, req.file?.buffer)
  res.status(200).json({ data: item })
}

export const reorderItems = async (req: Request, res: Response) => {
  const result = await itemService.reorderItems(currentUserId(req), req.body)
  res.status(200).json({ data: result })
}

export const deleteItem = async (req: Request, res: Response) => {
  await itemService.deleteItem(currentUserId(req), itemId(req), req.body)
  res.status(204).end()
}

export const linkPreview = async (req: Request, res: Response) => {
  const { url } = req.body as LinkPreviewInput
  const result = await previewLink(url)
  res.status(200).json({ data: result })
}
