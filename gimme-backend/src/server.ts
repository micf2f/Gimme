import { env } from './config/env.js'
import app from './app.js'
import { connectDB } from './config/db.js'
import { backfillItemPositions } from './config/migrations.js'

const startServer = async () => {
  try {
    await connectDB()
    await backfillItemPositions()
    app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`)
    })
  } catch (error) {
    console.error('Server failed:', error)
    process.exit(1)
  }
}

startServer()
