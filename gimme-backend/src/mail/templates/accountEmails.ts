import type { LanguageId } from '../../config/languages.js'
import { emailTexts, toHtml } from '../texts/index.js'
import { c, plainText, renderEmail } from './layout.js'

/** An account email with a one-time link, in the dark Gimme look */
const linkEmail = (kind: 'passwordReset' | 'verifyEmail', validity: 'oneHour' | 'oneDay') =>
  (language: LanguageId, { nickname, link }: { nickname: string, link: string }) => {
    const t = emailTexts(language)
    const m = t[kind]
    const validFor = t[validity]
    return {
      subject: m.subject,
      text: plainText([t.hi(nickname), '', ...m.text(validFor), link, '', m.textIgnore], t.tagline),
      html: renderEmail({
        language,
        tagline: t.tagline,
        subject: m.subject,
        preview: m.preview(validFor),
        heading: toHtml(m.heading),
        intro: toHtml(m.intro(nickname)),
        button: { label: m.button, href: link },
        note: toHtml(t.linkNote(validFor), c.text),
        footer: toHtml(m.footer),
      }),
    }
  }

export const passwordResetEmail = linkEmail('passwordReset', 'oneHour')

/** Sent when the owner turns on email notifications */
export const verifyEmailEmail = linkEmail('verifyEmail', 'oneDay')
