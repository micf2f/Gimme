import { forwardOnly, type MigrationDb } from '../config/migrationKit.js'

/**
 * Fields added after a document was created are missing in it (Mongoose only fills defaults when it reads
 * through the model, lean queries and the shell see nothing). Give old documents the model's defaults,
 * so every document has the same shape.
 */
const DEFAULTS: Record<string, Record<string, unknown>> = {
  items: {
    url: null,
    altUrl: null,
    imageId: null,
    imageAspect: null,
    price: null,
    note: null,
    reservation: null,
    archivedAt: null,
    archivedReason: null,
  },
  users: {
    theme: null,
    language: 'en',
    emailVerifiedAt: null,
    notifyReservations: false,
    emailVerifySends: [],
    passwordResetSends: [],
  },
}

export const up = async (db: MigrationDb) => {
  for (const [collection, fields] of Object.entries(DEFAULTS)) {
    for (const [field, value] of Object.entries(fields)) {
      await db.collection(collection).updateMany({ [field]: { $exists: false } }, { $set: { [field]: value } })
    }
  }
}

export const down = forwardOnly
