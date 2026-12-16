import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5080),
  // Number of reverse proxies in front of the app (Render = 1), so rate limits see real IPs. Never more than the
  // real number: clients could then fake their IP via X-Forwarded-For.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  MONGODB_URI: z.string().min(1),
  CLIENT_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  MAIL_FROM: z.string().default('Gimme <no-reply@gimme.local>'),
  MAIL_FROM_NAME: z.string().trim().min(1).default('Gimme'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  BREVO_API_KEY: z.string().trim().optional(),
  // e.g. https://gimme.onrender.com: photo links in emails, share-link previews
  PUBLIC_URL: z.string().trim().optional().transform(url => url?.replace(/\/+$/, '') || undefined),
  // Built frontend to serve (one service), relative to gimme-backend; not set = API only
  FRONTEND_DIST: z.string().trim().optional(),
}).superRefine((env, ctx) => {
  // Email links and link previews must lead to the live site, never to a developer's machine
  if (env.NODE_ENV !== 'production') return
  for (const key of ['CLIENT_URL', 'PUBLIC_URL'] as const) {
    if (!env[key]?.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: [key], message: 'In production: the site’s https:// address' })
    }
  }
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment variables:', z.flattenError(parsed.error).fieldErrors)
  process.exit(1)
}

export const env = parsed.data
export const isProd = env.NODE_ENV === 'production'
