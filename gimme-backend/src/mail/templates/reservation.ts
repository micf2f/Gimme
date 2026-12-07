import type { ThemeId } from '../../config/themes.js'
import { c, escapeHtml, plainText, renderEmail, serif } from './layout.js'
import { emailTheme, renderThemedEmail, shortNote, themedWishCard, type WishCardInput, type WishPart } from './themedLayout.js'

/**
 * Guest emails for reservations. Confirm + "reserved for you" wear the owner's wishlist theme with a card of
 * the wish (themedLayout.ts); "wishlist deleted" is an account email in the dark Gimme look (layout.ts).
 */

/** The wish as shown in the card, plus the owner's theme */
type Wish = WishCardInput & { theme: ThemeId | null }

const fromList = (ownerNickname: string) => `from ${ownerNickname}’s wishlist`

/** Plain-text lines describing the wish (for clients without HTML) */
const wishText = (wish: Wish) => [
  `${wish.title} (${fromList(wish.ownerNickname)})`,
  ...(wish.price ? [`Price: ${wish.price}`] : []),
  ...(wish.url ? [`Where to buy it: ${wish.url}`] : []),
  ...(wish.altUrl ? [`Alternative link: ${wish.altUrl}`] : []),
  ...(wish.note ? [`Note: ${shortNote(wish.note)}`] : []),
]

/** 1. "Confirm your reservation": the wish is NOT held until the guest clicks */
export function confirmReservationEmail(wish: Wish & { link: string, validFor: string }) {
  const { title, link, validFor } = wish
  const theme = emailTheme(wish.theme)
  const subject = `Confirm your reservation: ${title}`

  const text = plainText([
    'Hi!',
    '',
    'You asked to reserve this gift on Gimme:',
    ...wishText(wish),
    '',
    `Open this link to confirm (valid for ${validFor}):`,
    link,
    '',
    'Until you confirm, someone else can still reserve it.',
    'If you didn\'t ask for this, just ignore this email. Nothing will be reserved.',
  ])

  const html = renderThemedEmail({
    theme,
    subject,
    preview: `One click to reserve "${title}". The link is valid for ${validFor}.`,
    heading: 'Confirm your reservation',
    intro: 'You’re one click away from reserving this gift.<br>Until you confirm, someone else can still take it.',
    details: themedWishCard(theme, wish),
    button: { label: 'Confirm reservation', href: link },
    note: `The link works once and is valid for <strong style="color:${theme.text};">${validFor}</strong>.`,
    footer: 'If you didn’t ask for this, just ignore this email.<br>Nothing will be reserved.',
  })

  return { subject, text, html }
}

/** 2. "Reserved for you", with the cancel button (the link never expires) */
export function reservedEmail(wish: Wish & { cancelLink: string, wishlistLink: string }) {
  const { title, ownerNickname, cancelLink, wishlistLink } = wish
  const theme = emailTheme(wish.theme)
  const subject = `Reserved for you: ${title}`

  const text = plainText([
    'Done! This gift is now reserved for you:',
    ...wishText(wish),
    '',
    `${ownerNickname} will see that it's reserved, but never by whom. It stays a surprise.`,
    `The wishlist: ${wishlistLink}`,
    '',
    'Changed your mind? Cancel the reservation here, so someone else can take it:',
    cancelLink,
    '',
    'Keep this email: it\'s the only way to cancel.',
  ])

  const html = renderThemedEmail({
    theme,
    subject,
    preview: `"${title}" is reserved for you. ${ownerNickname} won't find out who.`,
    heading: 'It’s reserved for you!',
    intro: `${escapeHtml(ownerNickname)} will see that this gift is taken,<br>but never by whom. It stays a surprise.`,
    details: themedWishCard(theme, wish)
      + `<div style="font-family:'Onest', 'Segoe UI', Helvetica, Arial, sans-serif;font-size:14px;padding-top:14px;"><a href="${escapeHtml(wishlistLink)}" target="_blank" style="color:${theme.accent};text-decoration:underline;font-weight:600;">Open ${escapeHtml(ownerNickname)}’s wishlist</a></div>`,
    button: { label: 'Cancel reservation', href: cancelLink },
    note: 'Changed your mind? The button frees the gift for someone else.<br>It works any time, as long as you keep this email.',
    footer: 'Keep this email: it’s the only way to cancel the reservation.',
  })

  return { subject, text, html }
}

const PART_NAMES: Record<WishPart, string> = {
  photo: 'photo',
  price: 'price',
  url: 'shop link',
  altUrl: 'alternative link',
  note: 'note',
}

/** "the price and the note" */
const listParts = (parts: WishPart[]) => {
  const names = parts.map(part => `the ${PART_NAMES[part]}`)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? ''
}

/** The owner edited a wish this guest reserved: the new card with the changed parts marked */
export function wishUpdatedEmail(wish: Wish & { changedParts: WishPart[], wishlistLink: string }) {
  const { title, ownerNickname, changedParts: changed, wishlistLink } = wish
  const theme = emailTheme(wish.theme)
  const subject = `A wish you reserved was updated: ${title}`
  const what = listParts(changed)

  const text = plainText([
    `${ownerNickname} updated a wish you reserved. What changed: ${what}.`,
    '',
    ...wishText(wish),
    '',
    'Your reservation stays as it is.',
    `The wishlist: ${wishlistLink}`,
    'Changed your mind? Use the cancel link from your "Reserved for you" email.',
  ])

  const html = renderThemedEmail({
    theme,
    subject,
    preview: `${ownerNickname} changed ${what}. Your reservation stays as it is.`,
    heading: 'A wish you reserved was updated',
    intro: `${escapeHtml(ownerNickname)} changed ${escapeHtml(what)}.<br>Your reservation stays as it is.`,
    details: themedWishCard(theme, { ...wish, changed: new Set(changed) }),
    button: { label: `Open ${ownerNickname}’s wishlist`, href: wishlistLink },
    note: 'Changed your mind? Use the cancel button<br>in your “Reserved for you” email.',
    footer: 'You got this email because you reserved this gift on Gimme.',
  })

  return { subject, text, html }
}

/** The owner removed a wish this guest reserved ("changed my mind"): the reservation is gone */
export function wishRemovedEmail(wish: Wish & { wishlistLink: string }) {
  const { title, ownerNickname, wishlistLink } = wish
  const theme = emailTheme(wish.theme)
  const subject = `A wish you reserved was removed: ${title}`

  const text = plainText([
    `${ownerNickname} removed a wish you reserved from their wishlist, so your reservation is cancelled:`,
    ...wishText(wish),
    '',
    'There\'s nothing you need to do. Maybe another wish from the list would make a lovely gift?',
    `The wishlist: ${wishlistLink}`,
  ])

  const html = renderThemedEmail({
    theme,
    subject,
    preview: `${ownerNickname} changed their mind about "${title}". Your reservation is cancelled.`,
    heading: 'A wish you reserved was removed',
    intro: `${escapeHtml(ownerNickname)} changed their mind about this wish<br>and removed it, so your reservation is cancelled.`,
    details: themedWishCard(theme, wish),
    button: { label: `See ${ownerNickname}’s other wishes`, href: wishlistLink },
    note: 'There’s nothing you need to do.<br>Maybe another wish from the list would make a lovely gift?',
    footer: 'You got this email because you reserved this gift on Gimme.',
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
    .map(title => `<div style="font-family:${serif};font-size:18px;line-height:1.4;color:${c.cream};padding:4px 0;">${escapeHtml(title)}</div>`)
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
