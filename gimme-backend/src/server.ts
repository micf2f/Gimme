import { env } from './config/env.js'
import app from './app.js'
import { connectDB } from './config/db.js'
import { runMigrations } from './config/migrations.js'

const startServer = async () => {
  try {
    await connectDB()
    // Before taking requests: the app never runs on half-migrated data
    await runMigrations()
    app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`)
    })
  } catch (error) {
    console.error('Server failed:', error)
    process.exit(1)
  }
}

startServer()
