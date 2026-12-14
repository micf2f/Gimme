import { emailTexts, toPlain } from '../texts/index.js'
import { themedEmail, type Wish, wishText } from './themedLayout.js'

/** To the OWNER (notifications on + email confirmed). Never says who reserved / cancelled. */
const ownerEmail = (kind: 'reserved' | 'cancelled') => (wish: Wish & { wishlistLink: string }) => {
  const t = emailTexts(wish.language)
  const m = kind === 'reserved' ? t.ownerReserved : t.ownerCancelled
  const card = { fromLabel: t.card.fromYourList }
  return themedEmail(wish, t, {
    subject: m.subject(wish.title),
    preview: m.preview(wish.title),
    heading: m.heading,
    intro: m.intro,
    button: { label: t.owner.button, href: wish.wishlistLink },
    footer: t.owner.footer,
    card,
    lines: [
      m.textIntro,
      ...wishText(t, { ...wish, ...card }),
      '',
      kind === 'reserved' ? t.ownerReserved.textSurprise : t.ownerCancelled.textFree,
      t.owner.wishlistLine(wish.wishlistLink),
      '',
      toPlain(t.owner.footer),
    ],
  })
}

export const wishReservedOwnerEmail = ownerEmail('reserved')
export const reservationCancelledOwnerEmail = ownerEmail('cancelled')
