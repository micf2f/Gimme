import type { LanguageId } from '../../config/languages.js'
import { emailTexts, toHtml } from '../texts/index.js'
import { c, plainText, renderEmail } from './layout.js'

type Input = {
  nickname: string
  link: string
}

/** Account email (dark Gimme look, 24-hour link): sent the first time the owner turns on email notifications */
export function verifyEmailEmail(language: LanguageId, { nickname, link }: Input) {
  const t = emailTexts(language)
  const m = t.verifyEmail
  const validFor = t.oneDay

  const text = plainText([
    t.hi(nickname),
    '',
    ...m.text(validFor),
    link,
    '',
    m.textIgnore,
  ], t.tagline)

  const html = renderEmail({
    language,
    tagline: t.tagline,
    subject: m.subject,
    preview: m.preview(validFor),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro(nickname)),
    button: { label: m.button, href: link },
    note: toHtml(t.linkNote(validFor), c.text),
    footer: toHtml(m.footer),
  })

  return { subject: m.subject, text, html }
}
