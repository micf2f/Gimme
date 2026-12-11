import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { config, status, up } from 'migrate-mongo'
import mongoose from 'mongoose'
import { env } from './env.js'

/**
 * Database migrations (migrate-mongo). Each file in src/migrations changes the data once: the `changelog`
 * collection remembers which files ran, so new ones run in file-name (= date) order on the next server start.
 * Forward-only: to undo a change, write a new migration. Create one with `npm run migrate:create <name>`.
 */

const here = fileURLToPath(import.meta.url)
/** src/migrations under tsx (dev), dist/migrations once compiled */
export const MIGRATIONS_DIR = path.join(path.dirname(here), '..', 'migrations')
/** .ts under tsx, .js once compiled (so the compiled server runs the compiled migrations) */
const MIGRATION_EXTENSION = path.extname(here)

/** Which migrations ran (written by migrate-mongo) */
const CHANGELOG = 'changelog'

/** A crashed run leaves its lock behind: it expires after this, so a restart can carry on */
const LOCK_TTL_SECONDS = 120
const LOCK_RETRY_MS = 5_000
/** Long enough for a left-over lock to expire (Mongo removes expired documents about once a minute) */
const LOCK_RETRY_ATTEMPTS = 40

config.set({
  // Not used to connect: migrations run on the app's own Mongoose connection
  mongodb: { url: env.MONGODB_URI },
  migrationsDir: MIGRATIONS_DIR,
  migrationFileExtension: MIGRATION_EXTENSION,
  changelogCollectionName: CHANGELOG,
  // Two servers starting at once: the second waits instead of running the same migration twice
  lockCollectionName: 'changelog_lock',
  lockTtl: LOCK_TTL_SECONDS,
  useFileHash: false,
  moduleSystem: 'esm',
})

const connection = () => {
  const db = mongoose.connection.db
  if (!db) throw new Error('Connect to MongoDB before running migrations')
  return { db, client: mongoose.connection.getClient() }
}

/**
 * migrate-mongo remembers a migration by its full file name, so "x.ts" (run under tsx) and "x.js" (run compiled)
 * would look like two different migrations and run twice. Before every run, entries written with the other
 * extension are renamed to the one in use, so both see the same history.
 */
const alignChangelog = async (db: mongoose.mongo.Db) => {
  const other = MIGRATION_EXTENSION === '.ts' ? '.js' : '.ts'
  const changelog = db.collection<{ fileName: string }>(CHANGELOG)
  const entries = await changelog.find({ fileName: { $regex: `\\${other}$` } }).toArray()
  if (!entries.length) return
  await changelog.bulkWrite(entries.map(({ _id, fileName }) => ({
    updateOne: { filter: { _id }, update: { $set: { fileName: fileName.slice(0, -other.length) + MIGRATION_EXTENSION } } },
  })))
}

/** Runs every migration that hasn't run yet; a failing one stops the rest (and the server start) */
export const runMigrations = async (): Promise<string[]> => {
  const { db, client } = connection()
  await alignChangelog(db)
  for (let attempt = 1; ; attempt++) {
    try {
      const applied = await up(db, client)
      for (const fileName of applied) console.log(`Migration applied: ${fileName}`)
      return applied
    } catch (error) {
      const locked = error instanceof Error && error.message.includes('lock is in place')
      if (!locked || attempt >= LOCK_RETRY_ATTEMPTS) throw error
      if (attempt === 1) console.log('Migrations: another run holds the lock, waiting…')
      await sleep(LOCK_RETRY_MS)
    }
  }
}

/** Every migration file with the time it ran, or 'PENDING' */
export const migrationStatus = async () => {
  const { db } = connection()
  await alignChangelog(db)
  return status(db)
}
