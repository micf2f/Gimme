import type { ThemeId } from '../../config/themes.js'
import { plainText } from './layout.js'
import { emailTheme, renderThemedEmail, shortNote, themedWishCard, type WishCardInput } from './themedLayout.js'

/**
 * Emails to the wishlist OWNER (only when they turned notifications on and confirmed their email).
 * They wear the owner's own wishlist theme with a card of the wish, and never say who reserved / cancelled.
 */

type Wish = WishCardInput & { theme: ThemeId | null }

type Input = Wish & {
  /** The owner's own wishlist page */
  wishlistLink: string
}

const FROM_YOUR_LIST = 'from your wishlist'

const footer = 'You get these emails because notifications are on.<br>Turn them off any time in the menu on Gimme.'
const footerText = 'You get these emails because notifications are on. Turn them off any time in the menu on Gimme.'

const wishText = (wish: Wish) => [
  wish.title,
  ...(wish.price ? [`Price: ${wish.price}`] : []),
  ...(wish.url ? [`Link: ${wish.url}`] : []),
  ...(wish.note ? [`Note: ${shortNote(wish.note)}`] : []),
]

/** Someone reserved one of the owner's wishes */
export function wishReservedOwnerEmail(wish: Input) {
  const { title, wishlistLink } = wish
  const theme = emailTheme(wish.theme)
  const subject = `One of your wishes was reserved: ${title}`

  const text = plainText([
    'Good news! Someone reserved this wish from your list:',
    ...wishText(wish),
    '',
    'We don\'t tell you who it was, so it stays a surprise.',
    `Your wishlist: ${wishlistLink}`,
    '',
    footerText,
  ])

  const html = renderThemedEmail({
    theme,
    subject,
    preview: `Someone reserved "${title}". Who? That's the surprise.`,
    heading: 'Your wish was reserved!',
    intro: 'Someone is getting this gift for you.<br>We won’t tell you who, so it stays a surprise.',
    details: themedWishCard(theme, { ...wish, fromLabel: FROM_YOUR_LIST }),
    button: { label: 'Open my wishlist', href: wishlistLink },
    footer,
  })

  return { subject, text, html }
}

/** A reservation on one of the owner's wishes was cancelled: the wish is free again */
export function reservationCancelledOwnerEmail(wish: Input) {
  const { title, wishlistLink } = wish
  const theme = emailTheme(wish.theme)
  const subject = `A reservation was cancelled: ${title}`

  const text = plainText([
    'A reservation on this wish from your list was cancelled:',
    ...wishText(wish),
    '',
    'The wish is free again, so your friends can reserve it.',
    `Your wishlist: ${wishlistLink}`,
    '',
    footerText,
  ])

  const html = renderThemedEmail({
    theme,
    subject,
    preview: `"${title}" is free again. Your friends can reserve it.`,
    heading: 'A reservation was cancelled',
    intro: 'This wish is free again,<br>so your friends can reserve it.',
    details: themedWishCard(theme, { ...wish, fromLabel: FROM_YOUR_LIST }),
    button: { label: 'Open my wishlist', href: wishlistLink },
    footer,
  })

  return { subject, text, html }
}
