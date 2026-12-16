import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import opentype, { type Font as ParsedFont } from '@shuding/opentype.js'
import satori, { type Font } from 'satori'
import sharp from 'sharp'
import type { LanguageId } from '../config/languages.js'
import type { ThemeId } from '../config/themes.js'
import { escapeHtml } from '../utils/html.js'
import { logo, themeArt } from './themeArt.generated.js'

/**
 * The picture messengers show for a share link (og:image): the owner's theme (colours, page pattern, title font,
 * the theme's picture for photo-less wishes), the Gimme logo, "<nickname>’s wishlist" and an "Open the list" button
 * in the owner's language. User's pick (2026-12-14, "B" without a text line). 1200×630 JPEG.
 * Colours, patterns and pictures come from gimme-frontend/src/index.css via `npm run og:sync`.
 */

// Raise when the design changes, so links already shared get the new picture
const CARD_VERSION = 1

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 630

const OPEN_LIST: Record<LanguageId, string> = {
  en: 'Open the list',
  ru: 'Открыть список',
  uk: 'Відкрити список',
}

// Like the list heading in the app (WishlistParts.tsx): bold, except where a theme makes it regular / semibold
const TITLE_WEIGHT: Record<ThemeId, 400 | 600 | 700> = {
  pink: 700,
  mono: 400,
  strict: 600,
  neon: 700,
  funny: 700,
  forest: 400,
  sky: 700,
  burgundy: 400,
  cat: 700,
}

// Layout (px): picture box on the left, text on the right
const PADDING_X = 80
const GAP = 64
const ART_BOX = 400
const TEXT_WIDTH = CARD_WIDTH - 2 * PADDING_X - ART_BOX - GAP
const TITLE_LINE_HEIGHT = 1.12

// ---- Fonts (@fontsource woff files: satori reads woff, not woff2) ----

const BODY_FONT = 'Onest'
// Weights each family needs: titles (see TITLE_WEIGHT), "Gimme!" (400), the button (Onest 600)
const FONT_FILES: Record<string, { pkg: string, weights: number[] }> = {
  'Onest': { pkg: 'onest', weights: [600] },
  'Pacifico': { pkg: 'pacifico', weights: [400] },
  'Yeseva One': { pkg: 'yeseva-one', weights: [400] },
  'IBM Plex Sans': { pkg: 'ibm-plex-sans', weights: [400, 600] },
  'Tektur': { pkg: 'tektur', weights: [400, 700] },
  'Nunito': { pkg: 'nunito', weights: [400, 700] },
  'Forum': { pkg: 'forum', weights: [400] },
  'Shantell Sans': { pkg: 'shantell-sans', weights: [400, 700] },
  'Great Vibes': { pkg: 'great-vibes', weights: [400] },
  'Comfortaa': { pkg: 'comfortaa', weights: [400, 700] },
}
// Latin + Cyrillic (Ukrainian / Russian nicknames), with the extended sets for letters like ë, ґ
const SUBSETS = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']

type LoadedFonts = {
  forSatori: Font[]
  /** family|weight → the parsed subset files, for measuring text */
  parsed: Map<string, ParsedFont[]>
}
let fonts: LoadedFonts | null = null

export const loadFonts = (): LoadedFonts => {
  if (fonts) return fonts
  const require = createRequire(import.meta.url)
  const forSatori: Font[] = []
  const parsed = new Map<string, ParsedFont[]>()
  for (const [name, { pkg, weights }] of Object.entries(FONT_FILES)) {
    const dir = path.join(path.dirname(require.resolve(`@fontsource/${pkg}/400.css`)), 'files')
    for (const weight of weights) {
      const files: ParsedFont[] = []
      for (const subset of SUBSETS) {
        let data: Buffer
        try {
          data = readFileSync(path.join(dir, `${pkg}-${subset}-${weight}-normal.woff`))
        } catch {
          continue // not every font has every extended set
        }
        // One name per file: satori keeps only one font per name + weight, so the sets are listed like a CSS stack
        forSatori.push({ name: `${name} ${subset}`, data, weight: weight as Font['weight'], style: 'normal' })
        files.push(opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer))
      }
      if (files.length === 0) throw new Error(`No font files for ${name} ${weight}`)
      parsed.set(`${name}|${weight}`, files)
    }
  }
  fonts = { forSatori, parsed }
  return fonts
}

/** "Onest latin, Onest latin-ext, Onest cyrillic, …": satori takes each letter from the first set that has it */
const fontStack = (family: string) => [family, BODY_FONT].flatMap(name => SUBSETS.map(subset => `${name} ${subset}`)).join(', ')

const hasGlyph = (files: ParsedFont[], char: string) => files.some(font => font.charToGlyphIndex(char) > 0)

/** Text width in px (per character, no kerning: close enough to pick a size) */
const measure = (text: string, family: string, weight: number, size: number) => {
  const { parsed } = loadFonts()
  const files = parsed.get(`${family}|${weight}`) ?? []
  const fallback = parsed.get(`${BODY_FONT}|600`) ?? []
  let width = 0
  for (const char of text) {
    const font = files.find(f => f.charToGlyphIndex(char) > 0) ?? fallback.find(f => f.charToGlyphIndex(char) > 0)
    if (font) width += ((font.charToGlyph(char).advanceWidth ?? 0) / font.unitsPerEm) * size
  }
  return width
}

/** Nicknames may hold emoji or scripts our fonts don't have: those are left out of the picture (not the page title) */
const drawable = (text: string) => {
  const { parsed } = loadFonts()
  const all = [...parsed.values()].flat()
  return [...text].filter(char => /\s/.test(char) || hasGlyph(all, char)).join('').replace(/\s+/g, ' ').trim()
}

/** Lines the text wraps into at this size (by words; a word longer than a line breaks anywhere) */
const lineCount = (text: string, family: string, weight: number, size: number) => {
  let lines = 1
  let used = 0
  const space = measure(' ', family, weight, size)
  for (const word of text.split(' ')) {
    const width = measure(word, family, weight, size)
    if (used > 0 && used + space + width <= TEXT_WIDTH) {
      used += space + width
    } else {
      if (used > 0) lines += 1
      lines += Math.max(0, Math.ceil(width / TEXT_WIDTH) - 1)
      used = width % TEXT_WIDTH || TEXT_WIDTH
    }
  }
  return lines
}

/** One line if the title still reads big (≥ 60px), else up to two lines (≥ 40px) */
const titleSize = (title: string, family: string, weight: number) => {
  for (let size = 84; size >= 60; size -= 2) {
    if (measure(title, family, weight, size) <= TEXT_WIDTH) return size
  }
  for (let size = 84; size > 40; size -= 2) {
    if (lineCount(title, family, weight, size) <= 2) return size
  }
  return 40
}

// ---- Picture ----

type Node = { type: string, props: Record<string, unknown> }
const el = (type: string, style: Record<string, unknown>, children?: unknown, props: Record<string, unknown> = {}): Node =>
  ({ type, props: { style, children, ...props } })

const svgBase64 = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
// "data:image/svg+xml,%3Csvg…" (as in index.css) → base64, which every renderer reads
const toBase64 = (dataUrl: string) => svgBase64(decodeURIComponent(dataUrl.slice(dataUrl.indexOf(',') + 1)))

// The picture box's shadow (0 18px 50px, 12% black). A big blur is slow to draw (seconds on a small server), so
// it's drawn once per corner radius at a quarter size and scaled up: a blur looks the same scaled.
const SHADOW_SCALE = 4
const SHADOW_BLUR = 25
const SHADOW_PAD = SHADOW_BLUR * 3
const shadows = new Map<number, string>()

const artBoxShadow = (radius: number) => {
  const size = ART_BOX + 2 * SHADOW_PAD
  let png = shadows.get(radius)
  if (!png) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size / SHADOW_SCALE}" height="${size / SHADOW_SCALE}">`
      + `<filter id="blur" filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation="${SHADOW_BLUR / SHADOW_SCALE}"/></filter>`
      + `<rect x="${SHADOW_PAD / SHADOW_SCALE}" y="${SHADOW_PAD / SHADOW_SCALE}" width="${ART_BOX / SHADOW_SCALE}" height="${ART_BOX / SHADOW_SCALE}" rx="${radius / SHADOW_SCALE}" fill-opacity="0.12" filter="url(#blur)"/></svg>`
    png = `data:image/png;base64,${new Resvg(svg).render().asPng().toString('base64')}`
    shadows.set(radius, png)
  }
  return `<image href="${png}" x="${PADDING_X - SHADOW_PAD}" y="${(CARD_HEIGHT - ART_BOX) / 2 + 18 - SHADOW_PAD}" width="${size}" height="${size}"/>`
}

/** The page behind the card: colour, the theme's tiled pattern, gradients like .app-bg, the picture box's shadow */
const backgroundSvg = (theme: ThemeId) => {
  const { tokens, pattern } = themeArt[theme]
  const defs: string[] = []
  const layers = [`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${tokens.bg}"/>`]
  // index.css: [data-theme='strict'] .app-bg linear-gradient(180deg, #151922 0%, #0f1115 45%)
  if (theme === 'strict') {
    defs.push('<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151922"/><stop offset=".45" stop-color="#0f1115"/></linearGradient>')
    layers.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#fade)"/>`)
  }
  if (pattern) {
    defs.push(`<pattern id="tile" width="${pattern.width}" height="${pattern.height}" patternUnits="userSpaceOnUse">`
      + `<image href="${escapeHtml(toBase64(pattern.url))}" width="${pattern.width}" height="${pattern.height}"/></pattern>`)
    layers.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#tile)"/>`)
  }
  // index.css: [data-theme='burgundy'] .app-bg radial-gradient(120% 70% at 50% -10%, rgb(122 22 52 / .55), transparent 65%)
  if (theme === 'burgundy') {
    const rx = CARD_WIDTH * 1.2
    const ry = CARD_HEIGHT * 0.7
    defs.push(`<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${CARD_WIDTH / 2} ${-CARD_HEIGHT * 0.1}) scale(${rx} ${ry})">`
      + '<stop offset="0" stop-color="rgb(122,22,52)" stop-opacity=".55"/><stop offset=".65" stop-color="rgb(122,22,52)" stop-opacity="0"/></radialGradient>')
    layers.push(`<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#glow)"/>`)
  }
  layers.push(artBoxShadow(parseFloat(tokens.radiusCard)))
  return `<defs>${defs.join('')}</defs>${layers.join('')}`
}

const ARROW = (color: string) => svgBase64(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>`)

/** The card's foreground (logo, title, button, picture box), laid out by satori */
const foreground = (nickname: string, theme: ThemeId, language: LanguageId) => {
  const { tokens, picture } = themeArt[theme]
  const family = tokens.displayFont
  const weight = TITLE_WEIGHT[theme]
  // A one-weight font asked for bold (Pacifico) gets the browser's fake bold: a thin outline in the text colour
  const hasWeight = FONT_FILES[family]?.weights.includes(weight) ?? false
  const titleColor = theme === 'burgundy' ? tokens.gold : tokens.text
  const name = drawable(nickname)
  const title = name ? `${name}’s wishlist` : 'Wishlist'
  const size = titleSize(title, family, hasWeight ? weight : 400)
  const buttonBg = theme === 'burgundy' ? tokens.gold : tokens.accent
  const buttonText = theme === 'burgundy' ? '#2a0812' : tokens.accentContrast

  return el('div', {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    display: 'flex',
    alignItems: 'center',
    gap: GAP,
    padding: `0 ${PADDING_X}px`,
  }, [
    el('div', {
      width: ART_BOX,
      height: ART_BOX,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tokens.surface,
      border: `2px solid ${tokens.border}`,
      borderRadius: tokens.radiusCard,
    }, el('img', { width: 300, height: 300, objectFit: 'contain' }, undefined, { src: toBase64(picture), width: 300, height: 300 })),
    el('div', { width: TEXT_WIDTH, display: 'flex', flexDirection: 'column', gap: 22 }, [
      el('div', { display: 'flex', alignItems: 'center', gap: 14, fontFamily: fontStack(family), fontWeight: 400, fontSize: 34, color: titleColor }, [
        el('img', { width: 46, height: 46 }, undefined, { src: logo, width: 46, height: 46 }),
        'Gimme!',
      ]),
      el('div', {
        display: 'flex',
        fontFamily: fontStack(family),
        fontWeight: hasWeight ? weight : 400,
        fontSize: size,
        lineHeight: TITLE_LINE_HEIGHT,
        color: titleColor,
        wordBreak: 'break-word',
        ...(hasWeight ? {} : { WebkitTextStroke: `${(size / 40).toFixed(1)}px ${titleColor}` }),
      }, title),
      el('div', {
        display: 'flex',
        alignSelf: 'flex-start',
        alignItems: 'center',
        gap: 12,
        marginTop: 10,
        backgroundColor: buttonBg,
        color: buttonText,
        borderRadius: tokens.radiusControl,
        padding: '16px 34px',
        fontFamily: fontStack(BODY_FONT),
        fontWeight: 600,
        fontSize: 28,
      }, [OPEN_LIST[language], el('img', { width: 28, height: 28 }, undefined, { src: ARROW(buttonText), width: 28, height: 28 })]),
    ]),
  ])
}

/** Changes whenever the picture would: goes into its address, so messengers fetch the new one */
export const shareCardVersion = (nickname: string, theme: ThemeId, language: LanguageId) =>
  createHash('sha256').update(`${CARD_VERSION}|${theme}|${language}|${nickname}`).digest('base64url').slice(0, 10)

const render = async (nickname: string, theme: ThemeId, language: LanguageId) => {
  const front = await satori(foreground(nickname, theme, language), {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts: loadFonts().forSatori,
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">${backgroundSvg(theme)}${front}</svg>`
  const png = new Resvg(svg, { fitTo: { mode: 'original' }, font: { loadSystemFonts: false } }).render().asPng()
  return sharp(png).jpeg({ quality: 86, mozjpeg: true }).toBuffer()
}

// Recent pictures stay in memory (a link shared in a group chat is fetched by many apps at once)
const CACHE_SIZE = 60
const cache = new Map<string, Promise<Buffer>>()

/** The JPEG for a share link (cached by nickname + theme + language) */
export const shareCardJpeg = (nickname: string, theme: ThemeId, language: LanguageId) => {
  const key = `${theme}|${language}|${nickname}`
  const hit = cache.get(key)
  if (hit) {
    cache.delete(key)
    cache.set(key, hit) // most recently used goes last
    return hit
  }
  const picture = render(nickname, theme, language)
  cache.set(key, picture)
  picture.catch(() => cache.delete(key))
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!)
  return picture
}
