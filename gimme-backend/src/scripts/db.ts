import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import { env } from '../config/env.js'

/**
 * npm run db:backup                       every collection of the app's database (MONGODB_URI) → backups/<db>_<time>/
 * npm run db:restore <folder> [--to <db>] [--force]
 *                                         a backup back into the app's database (or <db>); refuses a database
 *                                         that has data, unless --force, which REPLACES the backed-up collections
 * npm run db:copy <from> <to>             one database into another on the same cluster (e.g. gimme → gimme-dev);
 *                                         refuses a target that has data
 * Compiled: node dist/scripts/db.js backup | restore … | copy …
 *
 * Plain Node, no MongoDB tools to install. Each collection is one EJSON file (types kept: ids, dates, photo
 * bytes) with its indexes. Everything is held in memory: fine for this app's size (a few MB).
 */

const { EJSON } = mongoose.mongo.BSON
type Db = mongoose.mongo.Db
type IndexDescription = mongoose.mongo.IndexDescriptionInfo
type CollectionDump = { indexes: IndexDescription[], documents: mongoose.mongo.Document[] }
type DbDump = Record<string, CollectionDump>

// gimme-backend/backups, from src/scripts and dist/scripts alike. Git-ignored: it holds real emails.
const BACKUPS_DIR = path.resolve(import.meta.dirname, '..', '..', 'backups')
const INSERT_BATCH = 500

const appDbName = () => mongoose.connection.db!.databaseName
const dbNamed = (name: string) => mongoose.connection.getClient().db(name)

const collectionNames = async (db: Db) =>
  (await db.listCollections({}, { nameOnly: true }).toArray())
    .map(c => c.name)
    .filter(name => !name.startsWith('system.'))
    .sort()

/** Names of the collections that hold at least one document */
const filledCollections = async (db: Db) => {
  const filled: string[] = []
  for (const name of await collectionNames(db)) {
    if (await db.collection(name).countDocuments({}, { limit: 1 })) filled.push(name)
  }
  return filled
}

const readDb = async (db: Db): Promise<DbDump> => {
  const dump: DbDump = {}
  for (const name of await collectionNames(db)) {
    const collection = db.collection(name)
    dump[name] = { indexes: await collection.indexes(), documents: await collection.find().toArray() }
  }
  return dump
}

const writeDb = async (db: Db, dump: DbDump, { replace }: { replace: boolean }) => {
  for (const [name, { indexes, documents }] of Object.entries(dump)) {
    if (replace) await db.collection(name).drop().catch(() => {})
    await db.createCollection(name).catch(() => {}) // already there = fine (empty, checked by the caller)
    const collection = db.collection(name)
    for (const { key, name: indexName, ...info } of indexes) {
      if (indexName === '_id_') continue
      // v (index format) and ns (old db.collection name) describe the old index, not options for the new one
      const options: Record<string, unknown> = { ...info }
      delete options.v
      delete options.ns
      await collection.createIndex(key, { ...options, name: indexName })
    }
    for (let i = 0; i < documents.length; i += INSERT_BATCH) {
      await collection.insertMany(documents.slice(i, i + INSERT_BATCH))
    }
    console.log(`  ${name}: ${documents.length}`)
  }
}

const refuseFilled = async (db: Db, hint: string) => {
  const filled = await filledCollections(db)
  if (filled.length) {
    throw new Error(`Database "${db.databaseName}" already has data (${filled.join(', ')}). ${hint}`)
  }
}

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '')

const backup = async () => {
  const name = appDbName()
  const dump = await readDb(dbNamed(name))
  const dir = path.join(BACKUPS_DIR, `${name}_${stamp()}`)
  await mkdir(dir, { recursive: true })
  for (const [collection, content] of Object.entries(dump)) {
    await writeFile(path.join(dir, `${collection}.json`), EJSON.stringify(content, { relaxed: false }))
    console.log(`  ${collection}: ${content.documents.length}`)
  }
  console.log(`Backup of "${name}" saved in ${dir}`)
}

const restore = async (folder: string | undefined, to: string | undefined, force: boolean) => {
  if (!folder) throw new Error('Name the backup: npm run db:restore <folder> [--to <db>] [--force]')
  const dir = path.isAbsolute(folder) ? folder : path.resolve(BACKUPS_DIR, folder)
  const dump: DbDump = {}
  for (const file of (await readdir(dir)).filter(f => f.endsWith('.json'))) {
    dump[file.slice(0, -'.json'.length)] = EJSON.parse(await readFile(path.join(dir, file), 'utf8'), { relaxed: false }) as CollectionDump
  }
  if (!Object.keys(dump).length) throw new Error(`No collections in ${dir}`)
  const db = dbNamed(to ?? appDbName())
  if (!force) await refuseFilled(db, 'Add --force to replace its collections with the backup.')
  console.log(`Restoring ${dir} into "${db.databaseName}"${force ? ' (replacing)' : ''}`)
  await writeDb(db, dump, { replace: force })
  console.log('Done')
}

const copy = async (from: string | undefined, to: string | undefined) => {
  if (!from || !to || from === to) throw new Error('Name two different databases: npm run db:copy <from> <to>')
  const source = dbNamed(from)
  if (!(await collectionNames(source)).length) throw new Error(`Database "${from}" doesn't exist or is empty`)
  const target = dbNamed(to)
  await refuseFilled(target, 'Copy into a new database, or drop this one first.')
  console.log(`Copying "${from}" → "${to}"`)
  await writeDb(target, await readDb(source), { replace: false })
  console.log('Done')
}

const main = async () => {
  const [command, ...args] = process.argv.slice(2)
  const flag = (name: string) => args.includes(name)
  const option = (name: string) => {
    const at = args.indexOf(name)
    return at === -1 ? undefined : args[at + 1]
  }
  const positional = args.filter((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--to')

  await mongoose.connect(env.MONGODB_URI)
  try {
    if (command === 'backup') await backup()
    else if (command === 'restore') await restore(positional[0], option('--to'), flag('--force'))
    else if (command === 'copy') await copy(positional[0], positional[1])
    else throw new Error('Commands: backup | restore <folder> [--to <db>] [--force] | copy <from> <to>')
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((error: Error) => {
  console.error(error.message)
  process.exit(1)
})
