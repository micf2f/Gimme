import { forwardOnly, type MigrationDb } from '../config/migrationKit.js'

/**
 * Items created before drag-and-drop have no `position`: give them -(creation time), the same value a new
 * wish gets, so every list keeps its old newest-first order. (Was `backfillItemPositions`, run on every start.)
 */
export const up = async (db: MigrationDb) => {
  await db.collection('items').updateMany(
    { position: { $exists: false } },
    [{ $set: { position: { $multiply: [{ $toLong: '$createdAt' }, -1] } } }],
  )
}

export const down = forwardOnly
