import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env, isProd } from './config/env.js'
import { frontend, serveFrontend } from './config/frontend.js'
import { errorHandler } from './middleware/errorHandler.js'
import imageRoutes from './routes/imageRoutes.js'
import reservationRoutes from './routes/reservationRoutes.js'
import shareRoutes from './routes/shareRoutes.js'
import userRoutes from './routes/userRoutes.js'
import wishlistRoutes from './routes/wishlistRoutes.js'

const app = express()

app.set('trust proxy', env.TRUST_PROXY)

// Security headers. Photos (/api/images) may be loaded cross-origin (frontend on another origin in development).
// The page's rules (CSP) matter when this server serves the frontend: its own scripts + the inline theme script,
// Google Fonts, photos from anywhere over https (shop pictures in the wish form), blob: for a picked file.
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ['\'self\'', ...(frontend?.scriptHashes ?? [])],
      styleSrc: ['\'self\'', 'https://fonts.googleapis.com', '\'unsafe-inline\''],
      fontSrc: ['\'self\'', 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ['\'self\'', 'data:', 'blob:', 'https:'],
      connectSrc: ['\'self\''],
      // Only on the real (https) site: on http://localhost it would send the app's own files to https
      upgradeInsecureRequests: isProd ? [] : null,
    },
  },
}))

// credentials: true lets the browser send the auth cookies cross-origin
app.use(cors({ origin: env.CLIENT_URL, credentials: true }))
// Photos come as multipart (itemBody.ts, own limits), so JSON bodies are always small
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

// Everything of the API lives under /api, so it never clashes with the app's page addresses (/share/abc…)
const api = express.Router()

api.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

api.use('/user', userRoutes)
api.use('/wishlist', wishlistRoutes)
api.use('/images', imageRoutes)
api.use('/share', shareRoutes)
api.use('/reservations', reservationRoutes)

api.use((_req, res) => {
  res.status(404).json({ code: 'notFound', message: 'Not found' })
})

app.use('/api', api)

if (frontend) serveFrontend(app, frontend)

app.use((_req, res) => {
  res.status(404).json({ code: 'notFound', message: 'Not found' })
})

app.use(errorHandler)

export default app
