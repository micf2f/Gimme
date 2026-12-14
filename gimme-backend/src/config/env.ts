import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5080),
  // Number of reverse proxies in front of the app (Render/Railway/Nginx = usually 1). 0 = no proxy.
  // Lets Express read the real client IP (rate limiting). Never set it higher than the real number of proxies:
  // clients could then fake their IP via X-Forwarded-For.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  MONGODB_URI: z.string().min(1),
  CLIENT_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  // Mail: BREVO_API_KEY → Brevo's HTTPS API; else SMTP_HOST → SMTP; else emails are printed to the console (dev mode)
  MAIL_FROM: z.string().default('Gimme <no-reply@gimme.local>'),
  // Every email is sent under this name, whatever name MAIL_FROM has (only its address is used)
  MAIL_FROM_NAME: z.string().trim().min(1).default('Gimme'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  // Brevo sends over HTTPS (hosts like Render's free plan block SMTP ports)
  BREVO_API_KEY: z.string().trim().optional(),
  // The app's public address (e.g. https://gimme.onrender.com). Brevo can't put the wish photo inside the
  // email, so it links to <PUBLIC_URL>/api/images/…. Not set → emails sent through Brevo show the theme symbol.
  PUBLIC_URL: z.string().trim().optional(),
  // Built frontend to serve from this server (one service), relative to gimme-backend: ../gimme-frontend/dist.
  // Not set → API only (local development uses the Vite dev server).
  FRONTEND_DIST: z.string().trim().optional(),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment variables:', z.flattenError(parsed.error).fieldErrors)
  process.exit(1)
}

export const env = parsed.data
export const isProd = env.NODE_ENV === 'production'
