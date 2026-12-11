import type mongoose from 'mongoose'

/**
 * What migration files import. Kept apart from the runner (migrations.ts), because migrate-mongo loads each
 * migration on its own: importing the runner from there would load it a second time.
 */

export type MigrationDb = mongoose.mongo.Db

/** For a migration's `down`: we never roll back, a fix is a new migration (and there's an Atlas backup) */
export const forwardOnly = async () => {
  throw new Error('Migrations are forward-only: write a new migration to change this back')
}
