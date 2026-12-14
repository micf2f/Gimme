import type { LanguageId } from '../../config/languages.js'
import { DEFAULT_THEME, type ThemeId } from '../../config/themes.js'
import { escapeHtml } from '../../utils/html.js'
import { type EmailTexts, toHtml } from '../texts/index.js'
import { type LayoutInput, plainText, responsiveCss, row, sans } from './layout.js'

/**
 * Emails about a wish wear the OWNER's wishlist theme, unlike account emails (dark Gimme look, layout.ts).
 * Colours and corners mirror gimme-frontend/src/index.css: keep them in sync. Gmail ignores web fonts, so
 * every display font has close fallbacks; no background patterns; no SVG, so photo-less wishes show a symbol.
 */

type EmailTheme = {
  page: string
  card: string
  /** Tinted boxes (note, photo placeholder) */
  soft: string
  text: string
  muted: string
  accent: string
  onAccent: string
  border: string
  radius: number
  buttonRadius: number
  display: string
  googleFont: string
  displayStyle?: string
  /** Thin scripts like Great Vibes read small */
  displayScale?: number
  /** Stands in for a missing photo */
  symbol: string
}

/**
 * A background that mail apps leave alone in dark mode: the colour plus the same colour as a gradient image.
 * Gmail's apps re-colour background-color in dark mode but never touch background-image.
 */
const bg = (color: string) => `background-color:${color};background-image:linear-gradient(${color},${color});`

const emailThemes: Record<ThemeId, EmailTheme> = {
  pink: {
    page: '#fff0f5',
    card: '#ffffff',
    soft: '#ffe4ef',
    text: '#4a1d3f',
    muted: '#9d6b8c',
    accent: '#ec4899',
    onAccent: '#ffffff',
    border: '#fbcfe8',
    radius: 0,
    buttonRadius: 0,
    display: `'Pacifico', 'Brush Script MT', 'Segoe Script', cursive`,
    googleFont: 'Pacifico',
    symbol: '♥',
  },
  mono: {
    page: '#f4f4f4',
    card: '#ffffff',
    soft: '#f4f4f4',
    text: '#111111',
    muted: '#737373',
    accent: '#a8844a',
    onAccent: '#ffffff',
    border: '#e5e5e5',
    radius: 0,
    buttonRadius: 0,
    display: `'Yeseva One', Georgia, 'Times New Roman', serif`,
    googleFont: 'Yeseva+One',
    symbol: '★',
  },
  strict: {
    page: '#0f1115',
    card: '#171a21',
    soft: '#20242d',
    text: '#e6e8ec',
    muted: '#8b93a3',
    accent: '#7aa2d6',
    onAccent: '#0f1115',
    border: '#2a2f3a',
    radius: 6,
    buttonRadius: 6,
    display: `'IBM Plex Sans', 'Segoe UI', Helvetica, Arial, sans-serif`,
    googleFont: 'IBM+Plex+Sans:wght@600',
    displayStyle: 'font-weight:600;letter-spacing:-0.01em;',
    symbol: '◆',
  },
  neon: {
    page: '#0b0b14',
    card: '#12121f',
    soft: '#1b1b2e',
    text: '#e8e8ff',
    muted: '#8f8fb8',
    accent: '#22d3ee',
    onAccent: '#0b0b14',
    border: '#2c2c4a',
    radius: 0,
    buttonRadius: 0,
    display: `'Tektur', 'Trebuchet MS', Verdana, sans-serif`,
    googleFont: 'Tektur:wght@700',
    displayStyle: 'font-weight:700;letter-spacing:0.04em;text-transform:uppercase;',
    symbol: '⚡',
  },
  funny: {
    page: '#fffbea',
    card: '#ffffff',
    soft: '#fff1b8',
    text: '#2b2350',
    muted: '#6b5f9a',
    accent: '#ef4623',
    onAccent: '#ffffff',
    border: '#2b2350',
    radius: 20,
    buttonRadius: 16,
    display: `'Nunito', 'Trebuchet MS', Verdana, sans-serif`,
    googleFont: 'Nunito:wght@800',
    displayStyle: 'font-weight:800;',
    symbol: '🎂',
  },
  forest: {
    page: '#ece4d6',
    card: '#e4d9c6',
    soft: '#d9ccb5',
    text: '#34372a',
    muted: '#7b7663',
    accent: '#4d5a3c',
    onAccent: '#f1ebdf',
    border: '#d3c6ae',
    radius: 14,
    buttonRadius: 10,
    display: `'Forum', Georgia, 'Times New Roman', serif`,
    googleFont: 'Forum',
    displayStyle: 'text-transform:uppercase;letter-spacing:0.12em;',
    symbol: '☀',
  },
  sky: {
    page: '#cfe8f9',
    card: '#ffffff',
    soft: '#eaf5fd',
    text: '#1f3a52',
    muted: '#6a8aa5',
    accent: '#2f8fd8',
    onAccent: '#ffffff',
    border: '#c4dff2',
    radius: 20,
    buttonRadius: 999,
    display: `'Shantell Sans', 'Comic Sans MS', 'Trebuchet MS', sans-serif`,
    googleFont: 'Shantell+Sans:wght@700',
    displayStyle: 'font-weight:700;',
    symbol: '☁',
  },
  burgundy: {
    page: '#1a050c',
    card: '#33101c',
    soft: '#431727',
    text: '#f7e9e1',
    muted: '#cba2aa',
    accent: '#d6b27c',
    onAccent: '#2a0812',
    border: '#5a3a2c',
    radius: 6,
    buttonRadius: 6,
    display: `'Great Vibes', 'Segoe Script', 'Brush Script MT', cursive`,
    googleFont: 'Great+Vibes',
    displayScale: 1.3,
    symbol: '✦',
  },
  cat: {
    page: '#f4ebdf',
    card: '#fffaf2',
    soft: '#f0e4d3',
    text: '#3d332c',
    muted: '#8f7d6c',
    accent: '#3b3431',
    onAccent: '#fffaf2',
    border: '#e6d7c3',
    radius: 16,
    buttonRadius: 12,
    display: `'Comfortaa', 'Trebuchet MS', Verdana, sans-serif`,
    googleFont: 'Comfortaa:wght@700',
    displayStyle: 'font-weight:700;',
    symbol: '🐾',
  },
}

/** Display-font size in px for this theme */
const ds = (t: EmailTheme, px: number) => Math.round(px * (t.displayScale ?? 1))

const emailTheme = (id: ThemeId | null) => emailThemes[id ?? DEFAULT_THEME]

export type WishPart = 'photo' | 'price' | 'url' | 'altUrl' | 'note'

type WishCardInput = {
  title: string
  ownerNickname: string
  imageUrl: string | null
  /** Formatted, e.g. "~850 UAH" */
  price: string | null
  url: string | null
  altUrl?: string | null
  note: string | null
  /** Parts marked "Updated"; a removed part says so */
  changed?: ReadonlySet<WishPart>
  /** Instead of "from X’s wishlist" (owner emails: "from your wishlist") */
  fromLabel?: string
}

/** The wish as the emails get it: card fields plus the owner's theme and language */
export type Wish = WishCardInput & { theme: ThemeId | null, language: LanguageId }

const NOTE_MAX = 220

const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Long notes are cut: the whole note is one click away on the wishlist */
const shortNote = (note: string) => note.length > NOTE_MAX ? `${note.slice(0, NOTE_MAX).trimEnd()}…` : note

/** Small accent tag next to a changed part */
const updatedTag = (t: EmailTheme, label: string, inline = true) =>
  `<span style="display:inline-block;vertical-align:middle;${inline ? 'margin-left:6px;' : ''}padding:2px 8px;font-family:${sans};font-size:11px;font-weight:700;line-height:1.4;letter-spacing:0.03em;text-transform:uppercase;color:${t.onAccent};${bg(t.accent)}border-radius:${Math.min(t.buttonRadius, 8)}px;">${label}</span>`

/** "Price removed" & co.: a part the owner took away, in the changed-wish email */
const removedLine = (t: EmailTheme, label: string) =>
  `<div style="font-family:${sans};font-size:14px;color:${t.muted};padding-top:8px;text-decoration:line-through;">${escapeHtml(label)}</div>`

const linkLine = (t: EmailTheme, label: string, url: string, tag: string) =>
  `<div style="font-family:${sans};font-size:14px;padding-top:6px;"><a href="${escapeHtml(url)}" target="_blank" style="color:${t.accent};text-decoration:underline;font-weight:600;">${escapeHtml(label)}&nbsp;&#8599;</a> <span style="color:${t.muted};">&middot; ${escapeHtml(hostname(url))}</span>${tag}</div>`

/** Photo (or the theme symbol), name, "from …'s wishlist", price, shop links, note */
function themedWishCard(t: EmailTheme, labels: EmailTexts['card'], wish: WishCardInput): string {
  const title = escapeHtml(wish.title)
  const changed = wish.changed ?? new Set<WishPart>()
  const tag = (part: WishPart) => changed.has(part) ? updatedTag(t, labels.updated) : ''

  const photo = wish.imageUrl
    ? `<img src="${escapeHtml(wish.imageUrl)}" alt="${title}" width="220" style="display:block;width:220px;max-width:100%;height:auto;margin:0 auto;border-radius:${Math.min(t.radius, 12)}px;border:0;">`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" width="120" height="120" style="${bg(t.soft)}border-radius:${Math.min(t.radius, 12)}px;"><tr><td align="center" valign="middle" style="font-size:44px;line-height:1;color:${t.accent};">${t.symbol}</td></tr></table>`
  const photoTag = changed.has('photo')
    ? `<tr><td align="center" style="padding-top:8px;">${updatedTag(t, wish.imageUrl ? labels.newPhoto : labels.photoRemoved, false)}</td></tr>`
    : ''

  const lines: string[] = []
  if (wish.price) {
    lines.push(`<div style="font-family:${sans};font-size:18px;font-weight:700;color:${t.text};padding-top:10px;">${escapeHtml(wish.price)}${tag('price')}</div>`)
  } else if (changed.has('price')) {
    lines.push(removedLine(t, labels.priceRemoved))
  }
  if (wish.url) {
    lines.push(linkLine(t, labels.showInShop, wish.url, tag('url')))
  }
  if (wish.altUrl) {
    lines.push(linkLine(t, labels.altLink, wish.altUrl, tag('altUrl')))
  } else if (changed.has('altUrl')) {
    lines.push(removedLine(t, labels.altLinkRemoved))
  }
  const noteBorder = changed.has('note') ? `border:2px solid ${t.accent};` : ''
  const note = wish.note
    ? `<tr><td style="padding:14px 0 0;">${changed.has('note') ? `<div style="text-align:left;padding-bottom:6px;">${updatedTag(t, labels.updated, false)}</div>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${bg(t.soft)}border-radius:${Math.min(t.radius, 10)}px;${noteBorder}"><tr><td style="padding:10px 14px;font-family:${sans};font-size:14px;line-height:1.5;color:${t.text};text-align:left;white-space:pre-line;">${escapeHtml(shortNote(wish.note))}</td></tr></table></td></tr>`
    : changed.has('note') ? `<tr><td align="center">${removedLine(t, labels.noteRemoved)}</td></tr>` : ''

  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${t.border};border-radius:${t.radius}px;${bg(t.card)}">
  <tr>
    <td align="center" class="m-card" style="padding:18px 18px 18px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center">${photo}</td></tr>
        ${photoTag}
        <tr>
          <td align="center" style="padding-top:14px;">
            <div style="font-family:${t.display};font-size:${ds(t, 22)}px;line-height:1.35;color:${t.text};${t.displayStyle ?? ''}">${title}</div>
            <div style="font-family:${sans};font-size:13px;color:${t.muted};padding-top:4px;">${escapeHtml(wish.fromLabel ?? labels.fromList(wish.ownerNickname))}</div>
            ${lines.join('')}
          </td>
        </tr>
        ${note}
      </table>
    </td>
  </tr>
</table>`
}

/** Same structure as layout.ts (one column, card, one button), in the wishlist's colours, fonts and corners */
function renderThemedEmail({ theme: t, language, tagline, subject, preview, heading, intro, details, button, note, footer }: LayoutInput & { theme: EmailTheme }): string {
  const buttonHtml = button
    ? `<table role="presentation" class="m-btn-wrap" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" bgcolor="${t.accent}" style="border-radius:${t.buttonRadius}px;${bg(t.accent)}">
                          <a href="${escapeHtml(button.href)}" target="_blank" class="m-btn" style="display:inline-block;padding:14px 30px;font-family:${sans};font-size:16px;font-weight:700;color:${t.onAccent};text-decoration:none;border-radius:${t.buttonRadius}px;">
                            ${escapeHtml(button.label)}
                          </a>
                        </td>
                      </tr>
                    </table>`
    : ''

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Each theme has fixed colours (dark ones too): mail apps must not re-colour it in dark mode (Gmail: see bg()) -->
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<style>:root { color-scheme: light only; supported-color-schemes: light only; }</style>
<title>${escapeHtml(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;700&family=${t.googleFont}&display=swap" rel="stylesheet">
${responsiveCss}
</head>
<body style="margin:0;padding:0;${bg(t.page)}">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${bg(t.page)}">
    <tr>
      <td align="center" class="m-outer" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;border-radius:${t.radius}px;overflow:hidden;border:1px solid ${t.border};${bg(t.card)}">

          <tr>
            <td align="center" class="m-head" style="padding:26px 24px 0;">
              <div style="font-family:${t.display};font-size:${ds(t, 30)}px;line-height:1.3;color:${t.accent};${t.displayStyle ?? ''}">Gimme!</div>
              <div style="width:36px;height:2px;${bg(t.accent)}margin:10px auto 0;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>

          <tr>
            <td class="m-body" style="padding:24px 28px 30px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${
                row(heading, `font-family:${t.display};font-size:${ds(t, 26)}px;line-height:1.3;color:${t.text};padding:0 0 10px;${t.displayStyle ?? ''}`, t.displayScale ? 'm-h1-script' : 'm-h1')
              }${
                row(intro, `font-family:${sans};font-size:16px;line-height:1.6;color:${t.text};padding:0 0 24px;`, 'm-intro')
              }${
                details ? row(details, 'padding:0 0 26px;') : ''
              }${
                button ? row(buttonHtml, 'padding:0 0 20px;') : ''
              }${
                note ? row(note, `font-family:${sans};font-size:14px;line-height:1.5;color:${t.muted};padding:0;`) : ''
              }
              </table>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
          <tr>
            <td align="center" style="padding:22px 16px 0;font-family:${sans};font-size:13px;line-height:1.6;color:${t.muted};">
              ${footer}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:10px 16px 0;font-family:${sans};font-size:12px;color:${t.muted};">
              Gimme &middot; ${escapeHtml(tagline)}
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`
}

/** The wish in plain text (owner emails already say whose list it is) */
export const wishText = (t: EmailTexts, wish: Wish) => [
  wish.fromLabel ? wish.title : `${wish.title} (${t.card.fromList(wish.ownerNickname)})`,
  ...(wish.price ? [`${t.card.price}: ${wish.price}`] : []),
  ...(wish.url ? [`${t.card.whereToBuy}: ${wish.url}`] : []),
  ...(wish.altUrl ? [`${t.card.altLink}: ${wish.altUrl}`] : []),
  ...(wish.note ? [`${t.card.note}: ${shortNote(wish.note)}`] : []),
]

/**
 * An email about one wish, in the owner's theme: texts with "\n" / **bold** (see texts/en.ts), the card (`card`
 * overrides its fields), an optional text `link` under it, and the plain-text `lines`.
 */
export const themedEmail = (wish: Wish, t: EmailTexts, email: {
  subject: string
  preview: string
  heading: string
  intro: string
  button?: { label: string, href: string }
  note?: string
  footer: string
  lines: string[]
  card?: Partial<WishCardInput>
  link?: { label: string, href: string }
}) => {
  const theme = emailTheme(wish.theme)
  const link = email.link
    ? `<div style="font-family:${sans};font-size:14px;padding-top:14px;"><a href="${escapeHtml(email.link.href)}" target="_blank" style="color:${theme.accent};text-decoration:underline;font-weight:600;">${escapeHtml(email.link.label)}</a></div>`
    : ''
  return {
    subject: email.subject,
    text: plainText(email.lines, t.tagline),
    html: renderThemedEmail({
      theme,
      language: wish.language,
      tagline: t.tagline,
      subject: email.subject,
      preview: email.preview,
      heading: toHtml(email.heading),
      intro: toHtml(email.intro),
      details: themedWishCard(theme, t.card, { ...wish, ...email.card }) + link,
      button: email.button,
      note: email.note && toHtml(email.note, theme.text),
      footer: toHtml(email.footer),
    }),
  }
}
