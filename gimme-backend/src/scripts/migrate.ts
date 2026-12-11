import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { connectDB, disconnectDB } from '../config/db.js'
import { migrationStatus, MIGRATIONS_DIR, runMigrations } from '../config/migrations.js'

/**
 * npm run migrate               run the migrations that haven't run yet (the server also does this on start)
 * npm run migrate:status        which ran when, which are pending
 * npm run migrate:create <name> new file in src/migrations, named by the current time (UTC) so files run in order
 * Compiled: node dist/scripts/migrate.js up | status
 */

const TEMPLATE = `import { forwardOnly, type MigrationDb } from '../config/migrationKit.js'

/** What changes and why */
export const up = async (db: MigrationDb) => {
  // e.g. await db.collection('items').updateMany({ field: { $exists: false } }, { $set: { field: null } })
}

export const down = forwardOnly
`

const create = async (name: string | undefined) => {
  const slug = (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (!slug) throw new Error('Name the migration: npm run migrate:create <name>')
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  // Always into src: compiled copies are made by the build
  const dir = path.resolve(MIGRATIONS_DIR, '..', '..', 'src', 'migrations')
  const file = path.join(dir, `${stamp}-${slug}.ts`)
  await writeFile(file, TEMPLATE, { flag: 'wx' })
  console.log(`Created ${path.relative(process.cwd(), file)}`)
}

const main = async () => {
  const [command = 'up', name] = process.argv.slice(2)
  if (command === 'create') {
    await create(name)
    return
  }
  await connectDB()
  try {
    if (command === 'up') {
      const applied = await runMigrations()
      if (!applied.length) console.log('Nothing to migrate')
    } else if (command === 'status') {
      for (const { fileName, appliedAt } of await migrationStatus()) {
        console.log(`${appliedAt === 'PENDING' ? 'PENDING                 ' : new Date(appliedAt).toISOString()}  ${fileName}`)
      }
    } else {
      throw new Error(`Unknown command "${command}": use up, status or create <name>`)
    }
  } finally {
    await disconnectDB()
  }
}

// migrate-mongo creates its lock index without awaiting it; closing the connection right after the run
// interrupts that call. Harmless (the index exists after the first run), so only that error is ignored.
process.on('unhandledRejection', (error: unknown) => {
  if (error instanceof Error && error.name === 'MongoClientClosedError') return
  console.error(error)
  process.exit(1)
})

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
