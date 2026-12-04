import { c, escapeHtml, plainText, renderEmail } from './layout.js'

type Input = {
  nickname: string
  link: string
  /** e.g. "1 hour" */
  validFor: string
}

/** Password reset email: the style reference for all Gimme emails (see layout.ts) */
export function passwordResetEmail({ nickname, link, validFor }: Input) {
  const subject = 'Reset your Gimme password'

  const text = plainText([
    `Hi ${nickname},`,
    '',
    'We got a request to reset the password for your Gimme account.',
    `Open this link to set a new one (valid for ${validFor}):`,
    link,
    '',
    'If you didn\'t ask for this, you can safely ignore this email. Your password won\'t change.',
  ])

  const html = renderEmail({
    subject,
    preview: `Set a new password for your Gimme account. The link is valid for ${validFor}.`,
    heading: 'Forgot your password?',
    intro: `Hi ${escapeHtml(nickname)}, no worries, it happens.<br>Tap the button below to choose a new password.`,
    button: { label: 'Set a new password', href: link },
    note: `The link works once and is valid for <strong style="color:${c.text};">${validFor}</strong>.`,
    footer: 'If you didn\'t ask for a new password, just ignore this email.<br>Your current password stays the same.',
  })

  return { subject, text, html }
}
