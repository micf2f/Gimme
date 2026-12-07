import { Item } from '../models/item.js'

/**
 * Items created before drag-and-drop have no `position`: give them -(creation time), the same value a new
 * wish gets, so every list keeps its old newest-first order. Safe to run on every start (only touches items
 * without a position).
 */
export const backfillItemPositions = async () => {
  const result = await Item.updateMany(
    { position: { $exists: false } },
    [{ $set: { position: { $multiply: [{ $toLong: '$createdAt' }, -1] } } }],
    { updatePipeline: true },
  )
  if (result.modifiedCount) console.log(`Migration: gave ${result.modifiedCount} items a position`)
}
