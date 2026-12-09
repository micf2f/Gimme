import type { LanguageId } from '../../config/languages.js'
import { en, type EmailTexts } from './en.js'
import { ru } from './ru.js'
import { uk } from './uk.js'

export type { EmailTexts }

const TEXTS: Record<LanguageId, EmailTexts> = { en, ru, uk }

export const emailTexts = (language: LanguageId): EmailTexts => TEXTS[language]

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/**
 * A text string → email HTML: escaped (names inside are user input), "\n" → <br>, **bold** → <strong>
 * (in `boldColor` if given).
 */
export const toHtml = (text: string, boldColor?: string) =>
  escape(text)
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.+?)\*\*/g, (_match, bold: string) =>
      `<strong${boldColor ? ` style="color:${boldColor};"` : ''}>${bold}</strong>`)

/** A text string for the plain-text version and the inbox preview: one line, no ** marks */
export const toPlain = (text: string) => text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\n/g, ' ')
