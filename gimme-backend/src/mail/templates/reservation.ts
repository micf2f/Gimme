import type { LanguageId } from '../../config/languages.js'
import { escapeHtml } from '../../utils/html.js'
import { emailTexts, toHtml } from '../texts/index.js'
import { c, plainText, renderEmail, serif } from './layout.js'
import { themedEmail, type Wish, type WishPart, wishText } from './themedLayout.js'

/** Guest emails, in the OWNER's language. All but "wishlist deleted" wear the owner's theme with the wish card. */

/** "Confirm your reservation" (24-hour link): the wish is NOT held until the guest clicks */
export function confirmReservationEmail(wish: Wish & { link: string }) {
  const t = emailTexts(wish.language)
  const m = t.confirmReservation
  return themedEmail(wish, t, {
    subject: m.subject(wish.title),
    preview: m.preview(wish.title, t.oneDay),
    heading: m.heading,
    intro: m.intro,
    button: { label: m.button, href: wish.link },
    note: t.linkNote(t.oneDay),
    footer: m.footer,
    lines: [t.hiGuest, '', m.textIntro, ...wishText(t, wish), '', m.textOpen(t.oneDay), wish.link, '', ...m.textOutro],
  })
}

/** "Reserved for you", with the cancel button (the link never expires) */
export function reservedEmail(wish: Wish & { cancelLink: string, wishlistLink: string }) {
  const t = emailTexts(wish.language)
  const m = t.reserved
  const owner = wish.ownerNickname
  return themedEmail(wish, t, {
    subject: m.subject(wish.title),
    preview: m.preview(wish.title, owner),
    heading: m.heading,
    intro: m.intro(owner),
    link: { label: t.openOwnerWishlist(owner), href: wish.wishlistLink },
    button: { label: m.button, href: wish.cancelLink },
    note: m.note,
    footer: m.footer,
    lines: [
      m.textIntro,
      ...wishText(t, wish),
      '',
      m.textSurprise(owner),
      t.wishlistLine(wish.wishlistLink),
      '',
      m.textCancel,
      wish.cancelLink,
      '',
      m.textKeep,
    ],
  })
}

/** The owner edited a wish this guest reserved: the new card with the changed parts marked */
export function wishUpdatedEmail(wish: Wish & { changedParts: WishPart[], wishlistLink: string }) {
  const t = emailTexts(wish.language)
  const m = t.wishUpdated
  const owner = wish.ownerNickname
  const what = m.joinParts(wish.changedParts.map(part => m.parts[part]))
  return themedEmail(wish, t, {
    subject: m.subject(wish.title),
    preview: m.preview(owner, what),
    heading: m.heading,
    intro: m.intro(owner, what),
    card: { changed: new Set(wish.changedParts) },
    button: { label: t.openOwnerWishlist(owner), href: wish.wishlistLink },
    note: m.note,
    footer: t.reservedFooter,
    lines: [m.textIntro(owner, what), '', ...wishText(t, wish), '', m.textStays, t.wishlistLine(wish.wishlistLink), m.textCancel],
  })
}

/** The owner removed a wish this guest reserved ("changed my mind"): the reservation is gone */
export function wishRemovedEmail(wish: Wish & { wishlistLink: string }) {
  const t = emailTexts(wish.language)
  const m = t.wishRemoved
  const owner = wish.ownerNickname
  return themedEmail(wish, t, {
    subject: m.subject(wish.title),
    preview: m.preview(wish.title),
    heading: m.heading,
    intro: m.intro(owner),
    button: { label: m.button(owner), href: wish.wishlistLink },
    note: m.note,
    footer: t.reservedFooter,
    lines: [m.textIntro(owner), ...wishText(t, wish), '', m.textOutro, t.wishlistLine(wish.wishlistLink)],
  })
}

/** The owner deleted their account: every reservation this guest had on that list is gone (dark Gimme look) */
export function wishlistDeletedEmail(language: LanguageId, { ownerNickname, titles }: { ownerNickname: string, titles: string[] }) {
  const t = emailTexts(language)
  const m = t.wishlistDeleted
  const subject = m.subject(ownerNickname)
  const cancelled = m.cancelled(titles.length)
  const list = titles
    .map(title => `<div style="font-family:${serif};font-size:18px;line-height:1.4;color:${c.cream};padding:4px 0;">${escapeHtml(title)}</div>`)
    .join('')

  return {
    subject,
    text: plainText([t.hiGuest, '', m.textIntro(ownerNickname, cancelled), ...titles.map(title => `- ${title}`), '', m.nothingToDo], t.tagline),
    html: renderEmail({
      language,
      tagline: t.tagline,
      subject,
      preview: m.preview(titles.length),
      heading: toHtml(m.heading),
      intro: toHtml(m.intro(ownerNickname, cancelled)),
      details: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${c.line};border-radius:12px;background:${c.header};"><tr><td align="center" style="padding:14px 18px;">${list}</td></tr></table>`,
      note: toHtml(m.nothingToDo),
      footer: toHtml(m.footer),
    }),
  }
}
