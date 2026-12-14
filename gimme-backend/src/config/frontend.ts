import crypto from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import express, { type Express, type Request } from 'express'
import { AppError } from '../errors/AppError.js'
import { CARD_HEIGHT, CARD_WIDTH, shareCardVersion } from '../og/shareCard.js'
import { getSharePreview } from '../services/shareService.js'
import { env } from './env.js'

/**
 * One service in production: besides the API (under /api), this server can serve the built frontend
 * (`gimme-frontend/dist`), so the app and its API share one address and its cookies. Off when FRONTEND_DIST is
 * not set (local development runs the Vite dev server instead).
 */

// gimme-backend, from src/config and dist/config alike: FRONTEND_DIST may be relative to it
const BACKEND_ROOT = path.resolve(import.meta.dirname, '..', '..')

const loadFrontend = () => {
  if (!env.FRONTEND_DIST) return null
  const dir = path.resolve(BACKEND_ROOT, env.FRONTEND_DIST)
  let indexHtml: string
  try {
    indexHtml = readFileSync(path.join(dir, 'index.html'), 'utf8')
  } catch {
    throw new Error(`FRONTEND_DIST: no index.html in ${dir}. Build the frontend first (npm run build in gimme-frontend).`)
  }
  // index.html has an inline script (applies the saved theme before the first paint): the CSP allows exactly it
  const scriptHashes = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${crypto.createHash('sha256').update(code).digest('base64')}'`)
  return { dir, indexHtml, scriptHashes }
}

export const frontend = loadFrontend()

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * A share link's page with link-preview tags (Telegram, Viber, WhatsApp, Facebook…): "<nickname>’s wishlist" and a
 * picture in the owner's theme (`/api/share/:slug/preview.jpg`). No description line (user's choice).
 * Unknown link → the plain page (the app shows its 404).
 */
const sharePage = async (indexHtml: string, req: Request) => {
  const slug = String(req.params.slug)
  let preview
  try {
    preview = await getSharePreview(slug)
  } catch (err) {
    if (!(err instanceof AppError)) console.error('Share page preview:', err)
    return indexHtml
  }
  const origin = (env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '')
  const pageUrl = `${origin}/share/${encodeURIComponent(slug)}`
  const imageUrl = `${origin}/api/share/${encodeURIComponent(slug)}/preview.jpg?v=${shareCardVersion(preview.nickname, preview.theme, preview.language)}`
  const tags = [
    ['property', 'og:site_name', 'Gimme!'],
    ['property', 'og:type', 'website'],
    ['property', 'og:title', `${preview.nickname}’s wishlist`],
    ['property', 'og:url', pageUrl],
    ['property', 'og:image', imageUrl],
    ['property', 'og:image:type', 'image/jpeg'],
    ['property', 'og:image:width', String(CARD_WIDTH)],
    ['property', 'og:image:height', String(CARD_HEIGHT)],
    ['name', 'twitter:card', 'summary_large_image'],
  ].map(([attr, key, value]) => `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`)
  return indexHtml.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`)
}

/** Built files, then the app's page for every other GET address (/share/abc, /wishlist…): the router takes it from there */
export const serveFrontend = (app: Express, { dir, indexHtml }: NonNullable<typeof frontend>) => {
  // Hashed file names never change content. A missing one is a real 404 (not the page), so a tab from before a
  // deploy notices and reloads (vite:preloadError in main.tsx)
  app.use('/assets', express.static(path.join(dir, 'assets'), { immutable: true, maxAge: '1y', index: false, fallthrough: false }))
  // favicon and other files from gimme-frontend/public: names don't change, so only cached briefly
  app.use(express.static(dir, { index: false, maxAge: '1h' }))
  app.get('/share/:slug', async (req, res) => {
    res.set('Cache-Control', 'no-cache').type('html').send(await sharePage(indexHtml, req))
  })
  app.get('/{*path}', (_req, res) => {
    // Never cached: a new deploy shows up on the next load
    res.set('Cache-Control', 'no-cache').type('html').send(indexHtml)
  })
}
