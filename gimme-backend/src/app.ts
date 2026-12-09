import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import imageRoutes from './routes/imageRoutes.js'
import reservationRoutes from './routes/reservationRoutes.js'
import shareRoutes from './routes/shareRoutes.js'
import userRoutes from './routes/userRoutes.js'
import wishlistRoutes from './routes/wishlistRoutes.js'

const app = express()

app.set('trust proxy', env.TRUST_PROXY)

// credentials: true lets the browser send the auth cookies cross-origin
app.use(cors({ origin: env.CLIENT_URL, credentials: true }))
app.use(express.json())
app.use(cookieParser())

// healthcheck
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/user', userRoutes)
app.use('/wishlist', wishlistRoutes)
app.use('/images', imageRoutes)
app.use('/share', shareRoutes)
app.use('/reservations', reservationRoutes)

app.use((_req, res) => {
  res.status(404).json({ code: 'notFound', message: 'Not found' })
})

app.use(errorHandler)

export default app
