import { c, escapeHtml, plainText, renderEmail } from './layout.js'

type Input = {
  nickname: string
  link: string
  /** e.g. "24 hours" */
  validFor: string
}

/** Account email (dark Gimme look): sent the first time the owner turns on email notifications */
export function verifyEmailEmail({ nickname, link, validFor }: Input) {
  const subject = 'Confirm your email for Gimme notifications'

  const text = plainText([
    `Hi ${nickname},`,
    '',
    'You turned on email notifications on Gimme. Once you confirm this email, we\'ll let you know',
    'when someone reserves one of your wishes or cancels a reservation (never who it was).',
    '',
    `Open this link to confirm (valid for ${validFor}):`,
    link,
    '',
    'If you didn\'t ask for this, just ignore this email. Nothing will change.',
  ])

  const html = renderEmail({
    subject,
    preview: `One click and you'll know when your wishes get reserved. The link is valid for ${validFor}.`,
    heading: 'Confirm your email',
    intro: `Hi ${escapeHtml(nickname)}! Confirm this email and we’ll let you know<br>when someone reserves one of your wishes or cancels a reservation.<br>We never tell you who it was.`,
    button: { label: 'Confirm email', href: link },
    note: `The link works once and is valid for <strong style="color:${c.text};">${validFor}</strong>.`,
    footer: 'If you didn’t turn on notifications, just ignore this email.<br>Nothing will change.',
  })

  return { subject, text, html }
}
