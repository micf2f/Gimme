import { forwardOnly, type MigrationDb } from '../config/migrationKit.js'

/**
 * Lists were sorted by `createdAt` before drag-and-drop; now they use { wishlistId, position }. The old index
 * is no longer declared in the model (so Mongoose won't recreate it) and only slows down writes.
 */
const INDEX = 'wishlistId_1_createdAt_-1'

export const up = async (db: MigrationDb) => {
  const items = db.collection('items')
  if (await items.indexExists(INDEX)) {
    await items.dropIndex(INDEX)
  }
}

export const down = forwardOnly
