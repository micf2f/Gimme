import { forwardOnly, type MigrationDb } from '../config/migrationKit.js'

/** Items from before drag-and-drop get -(creation time), like a new wish: lists keep their newest-first order */
export const up = async (db: MigrationDb) => {
  await db.collection('items').updateMany(
    { position: { $exists: false } },
    [{ $set: { position: { $multiply: [{ $toLong: '$createdAt' }, -1] } } }],
  )
}

export const down = forwardOnly
