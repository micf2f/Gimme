import type { LanguageId } from '../../config/languages.js'
import type { ThemeId } from '../../config/themes.js'
import { emailTexts, type EmailTexts, toHtml, toPlain } from '../texts/index.js'
import { plainText } from './layout.js'
import { emailTheme, renderThemedEmail, shortNote, themedWishCard, type WishCardInput } from './themedLayout.js'

/**
 * Emails to the wishlist OWNER (only when they turned notifications on and confirmed their email), in the
 * owner's language. They wear the owner's own wishlist theme with a card of the wish, and never say who
 * reserved / cancelled.
 */

type Wish = WishCardInput & { theme: ThemeId | null, language: LanguageId }

type Input = Wish & {
  /** The owner's own wishlist page */
  wishlistLink: string
}

const wishText = (t: EmailTexts, wish: Wish) => [
  wish.title,
  ...(wish.price ? [`${t.card.price}: ${wish.price}`] : []),
  ...(wish.url ? [`${t.card.link}: ${wish.url}`] : []),
  ...(wish.note ? [`${t.card.note}: ${shortNote(wish.note)}`] : []),
]

const ownerEmail = (wish: Input, kind: 'reserved' | 'cancelled') => {
  const { title, wishlistLink, language } = wish
  const t = emailTexts(language)
  const theme = emailTheme(wish.theme)

  const m = kind === 'reserved' ? t.ownerReserved : t.ownerCancelled
  const subject = m.subject(title)
  const middle = kind === 'reserved' ? t.ownerReserved.textSurprise : t.ownerCancelled.textFree

  const text = plainText([
    m.textIntro,
    ...wishText(t, wish),
    '',
    middle,
    t.owner.wishlistLine(wishlistLink),
    '',
    toPlain(t.owner.footer),
  ], t.tagline)

  const html = renderThemedEmail({
    theme,
    language,
    tagline: t.tagline,
    subject,
    preview: m.preview(title),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro),
    details: themedWishCard(theme, t.card, { ...wish, fromLabel: t.card.fromYourList }),
    button: { label: t.owner.button, href: wishlistLink },
    footer: toHtml(t.owner.footer),
  })

  return { subject, text, html }
}

/** Someone reserved one of the owner's wishes */
export const wishReservedOwnerEmail = (wish: Input) => ownerEmail(wish, 'reserved')

/** A reservation on one of the owner's wishes was cancelled: the wish is free again */
export const reservationCancelledOwnerEmail = (wish: Input) => ownerEmail(wish, 'cancelled')
