import { c, escapeHtml, plainText, renderEmail, textLink, wishCard } from './layout.js'

/** Guest emails for reservations, in the same look as the password reset email (layout.ts) */

type Wish = {
  /** Wish name */
  title: string
  /** Owner's nickname, for "from Meow's wishlist" */
  ownerNickname: string
}

const fromList = (ownerNickname: string) => `from ${ownerNickname}’s wishlist`

/** 1. "Confirm your reservation": the wish is NOT held until the guest clicks */
export function confirmReservationEmail({ title, ownerNickname, link, validFor }: Wish & { link: string, validFor: string }) {
  const subject = `Confirm your reservation: ${title}`

  const text = plainText([
    'Hi!',
    '',
    `You asked to reserve "${title}" ${fromList(ownerNickname)} on Gimme.`,
    `Open this link to confirm (valid for ${validFor}):`,
    link,
    '',
    'Until you confirm, someone else can still reserve it.',
    'If you didn\'t ask for this, just ignore this email. Nothing will be reserved.',
  ])

  const html = renderEmail({
    subject,
    preview: `One click to reserve "${title}". The link is valid for ${validFor}.`,
    heading: 'Confirm your reservation',
    intro: 'You’re one click away from reserving this gift.<br>Until you confirm, someone else can still take it.',
    details: wishCard(escapeHtml(title), escapeHtml(fromList(ownerNickname))),
    button: { label: 'Confirm reservation', href: link },
    note: `The link works once and is valid for <strong style="color:${c.text};">${validFor}</strong>.`,
    footer: 'If you didn’t ask for this, just ignore this email.<br>Nothing will be reserved.',
  })

  return { subject, text, html }
}

/** 2. "Reserved for you", with the cancel button (the link never expires) */
export function reservedEmail({ title, ownerNickname, url, cancelLink, wishlistLink }: Wish & {
  /** The shop link of the wish, if the owner added one */
  url: string | null
  cancelLink: string
  wishlistLink: string
}) {
  const subject = `Reserved for you: ${title}`

  const text = plainText([
    'Done!',
    '',
    `"${title}" ${fromList(ownerNickname)} is now reserved for you.`,
    `${ownerNickname} will see that it's reserved, but never by whom. It stays a surprise.`,
    ...(url ? ['', `Where to buy it: ${url}`] : []),
    `The wishlist: ${wishlistLink}`,
    '',
    'Changed your mind? Cancel the reservation here, so someone else can take it:',
    cancelLink,
    '',
    'Keep this email: it\'s the only way to cancel.',
  ])

  const shopLine = url ? `${textLink(escapeHtml(url), 'Show in shop')} &nbsp;&middot;&nbsp; ` : ''

  const html = renderEmail({
    subject,
    preview: `"${title}" is reserved for you. ${ownerNickname} won't find out who.`,
    heading: 'It’s reserved for you!',
    intro: `${escapeHtml(ownerNickname)} will see that this gift is taken,<br>but never by whom. It stays a surprise.`,
    details: wishCard(escapeHtml(title), escapeHtml(fromList(ownerNickname)))
      + `<div style="font-family:'Onest', 'Segoe UI', Helvetica, Arial, sans-serif;font-size:14px;line-height:1.5;padding-top:12px;">${shopLine}${textLink(escapeHtml(wishlistLink), 'Open the wishlist')}</div>`,
    button: { label: 'Cancel reservation', href: cancelLink },
    note: 'Changed your mind? The button frees the gift for someone else.<br>It works any time, as long as you keep this email.',
    footer: 'Keep this email: it’s the only way to cancel the reservation.',
  })

  return { subject, text, html }
}

/** 3. The owner deleted their account: every reservation this guest had on that list is gone */
export function wishlistDeletedEmail({ ownerNickname, titles }: { ownerNickname: string, titles: string[] }) {
  const several = titles.length > 1
  const subject = `${ownerNickname}’s wishlist was deleted`

  const text = plainText([
    'Hi!',
    '',
    `${ownerNickname} deleted their Gimme wishlist, so your ${several ? 'reservations are' : 'reservation is'} cancelled:`,
    ...titles.map(title => `- ${title}`),
    '',
    'There\'s nothing you need to do.',
  ])

  const list = titles
    .map(title => `<div style="font-family:'Yeseva One', Georgia, 'Times New Roman', serif;font-size:18px;line-height:1.4;color:${c.cream};padding:4px 0;">${escapeHtml(title)}</div>`)
    .join('')

  const html = renderEmail({
    subject,
    preview: `Your ${several ? 'reservations are' : 'reservation is'} cancelled. There's nothing you need to do.`,
    heading: 'This wishlist was deleted',
    intro: `${escapeHtml(ownerNickname)} deleted their wishlist,<br>so your ${several ? 'reservations are' : 'reservation is'} cancelled.`,
    details: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${c.line};border-radius:12px;background:${c.header};"><tr><td align="center" style="padding:14px 18px;">${list}</td></tr></table>`,
    note: 'There’s nothing you need to do.',
    footer: 'You got this email because you reserved a gift on Gimme.',
  })

  return { subject, text, html }
}
