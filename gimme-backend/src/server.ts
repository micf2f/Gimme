import type { Server } from 'node:http'
import { env } from './config/env.js'
import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { runMigrations } from './config/migrations.js'
import { loadFonts } from './og/shareCard.js'

const SHUTDOWN_TIMEOUT_MS = 10_000

/**
 * Hosts (Render, Docker, tsx watch) send SIGTERM before stopping the process: stop taking new requests,
 * let the running ones finish, then close the database. Stuck requests can't hold it past the timeout.
 */
const stopOnSignals = (server: Server) => {
  const stop = (signal: string) => {
    console.log(`${signal} received, shutting down`)
    setTimeout(() => {
      console.error('Shutdown took too long, exiting')
      process.exit(1)
    }, SHUTDOWN_TIMEOUT_MS).unref()
    server.close(async () => {
      await disconnectDB()
      process.exit(0)
    })
    // Keep-alive connections with no request in flight would keep server.close() waiting
    server.closeIdleConnections()
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}

const startServer = async () => {
  try {
    await connectDB()
    // Before taking requests: the app never runs on half-migrated data
    await runMigrations()
    const server = app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`)
      // Messengers give up on a slow link picture: the first one shouldn't wait for the fonts
      loadFonts()
    })
    stopOnSignals(server)
  } catch (error) {
    console.error('Server failed:', error)
    process.exit(1)
  }
}

startServer()
