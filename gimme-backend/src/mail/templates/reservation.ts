import type { LanguageId } from '../../config/languages.js'
import type { ThemeId } from '../../config/themes.js'
import { emailTexts, type EmailTexts, toHtml } from '../texts/index.js'
import { c, escapeHtml, plainText, renderEmail, serif } from './layout.js'
import { emailTheme, renderThemedEmail, shortNote, themedWishCard, type WishCardInput, type WishPart } from './themedLayout.js'

/**
 * Guest emails for reservations, in the OWNER's language. Confirm + "reserved for you" & co. wear the owner's
 * wishlist theme with a card of the wish (themedLayout.ts); "wishlist deleted" is an account email in the dark
 * Gimme look (layout.ts).
 */

/** The wish as shown in the card, plus the owner's theme and language */
type Wish = WishCardInput & { theme: ThemeId | null, language: LanguageId }

/** Plain-text lines describing the wish (for clients without HTML) */
const wishText = (t: EmailTexts, wish: Wish) => [
  `${wish.title} (${t.card.fromList(wish.ownerNickname)})`,
  ...(wish.price ? [`${t.card.price}: ${wish.price}`] : []),
  ...(wish.url ? [`${t.card.whereToBuy}: ${wish.url}`] : []),
  ...(wish.altUrl ? [`${t.card.altLink}: ${wish.altUrl}`] : []),
  ...(wish.note ? [`${t.card.note}: ${shortNote(wish.note)}`] : []),
]

/** 1. "Confirm your reservation" (24-hour link): the wish is NOT held until the guest clicks */
export function confirmReservationEmail(wish: Wish & { link: string }) {
  const { title, link, language } = wish
  const t = emailTexts(language)
  const m = t.confirmReservation
  const theme = emailTheme(wish.theme)
  const validFor = t.oneDay
  const subject = m.subject(title)

  const text = plainText([
    t.hiGuest,
    '',
    m.textIntro,
    ...wishText(t, wish),
    '',
    m.textOpen(validFor),
    link,
    '',
    ...m.textOutro,
  ], t.tagline)

  const html = renderThemedEmail({
    theme,
    language,
    tagline: t.tagline,
    subject,
    preview: m.preview(title, validFor),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro),
    details: themedWishCard(theme, t.card, wish),
    button: { label: m.button, href: link },
    note: toHtml(t.linkNote(validFor), theme.text),
    footer: toHtml(m.footer),
  })

  return { subject, text, html }
}

/** 2. "Reserved for you", with the cancel button (the link never expires) */
export function reservedEmail(wish: Wish & { cancelLink: string, wishlistLink: string }) {
  const { title, ownerNickname, cancelLink, wishlistLink, language } = wish
  const t = emailTexts(language)
  const m = t.reserved
  const theme = emailTheme(wish.theme)
  const subject = m.subject(title)

  const text = plainText([
    m.textIntro,
    ...wishText(t, wish),
    '',
    m.textSurprise(ownerNickname),
    t.wishlistLine(wishlistLink),
    '',
    m.textCancel,
    cancelLink,
    '',
    m.textKeep,
  ], t.tagline)

  const html = renderThemedEmail({
    theme,
    language,
    tagline: t.tagline,
    subject,
    preview: m.preview(title, ownerNickname),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro(ownerNickname)),
    details: themedWishCard(theme, t.card, wish)
      + `<div style="font-family:'Onest', 'Segoe UI', Helvetica, Arial, sans-serif;font-size:14px;padding-top:14px;"><a href="${escapeHtml(wishlistLink)}" target="_blank" style="color:${theme.accent};text-decoration:underline;font-weight:600;">${escapeHtml(t.openOwnerWishlist(ownerNickname))}</a></div>`,
    button: { label: m.button, href: cancelLink },
    note: toHtml(m.note),
    footer: toHtml(m.footer),
  })

  return { subject, text, html }
}

/** The owner edited a wish this guest reserved: the new card with the changed parts marked */
export function wishUpdatedEmail(wish: Wish & { changedParts: WishPart[], wishlistLink: string }) {
  const { title, ownerNickname, changedParts: changed, wishlistLink, language } = wish
  const t = emailTexts(language)
  const m = t.wishUpdated
  const theme = emailTheme(wish.theme)
  const subject = m.subject(title)
  const what = m.joinParts(changed.map(part => m.parts[part]))

  const text = plainText([
    m.textIntro(ownerNickname, what),
    '',
    ...wishText(t, wish),
    '',
    m.textStays,
    t.wishlistLine(wishlistLink),
    m.textCancel,
  ], t.tagline)

  const html = renderThemedEmail({
    theme,
    language,
    tagline: t.tagline,
    subject,
    preview: m.preview(ownerNickname, what),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro(ownerNickname, what)),
    details: themedWishCard(theme, t.card, { ...wish, changed: new Set(changed) }),
    button: { label: t.openOwnerWishlist(ownerNickname), href: wishlistLink },
    note: toHtml(m.note),
    footer: toHtml(t.reservedFooter),
  })

  return { subject, text, html }
}

/** The owner removed a wish this guest reserved ("changed my mind"): the reservation is gone */
export function wishRemovedEmail(wish: Wish & { wishlistLink: string }) {
  const { title, ownerNickname, wishlistLink, language } = wish
  const t = emailTexts(language)
  const m = t.wishRemoved
  const theme = emailTheme(wish.theme)
  const subject = m.subject(title)

  const text = plainText([
    m.textIntro(ownerNickname),
    ...wishText(t, wish),
    '',
    m.textOutro,
    t.wishlistLine(wishlistLink),
  ], t.tagline)

  const html = renderThemedEmail({
    theme,
    language,
    tagline: t.tagline,
    subject,
    preview: m.preview(title),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro(ownerNickname)),
    details: themedWishCard(theme, t.card, wish),
    button: { label: m.button(ownerNickname), href: wishlistLink },
    note: toHtml(m.note),
    footer: toHtml(t.reservedFooter),
  })

  return { subject, text, html }
}

/** 3. The owner deleted their account: every reservation this guest had on that list is gone */
export function wishlistDeletedEmail(language: LanguageId, { ownerNickname, titles }: { ownerNickname: string, titles: string[] }) {
  const t = emailTexts(language)
  const m = t.wishlistDeleted
  const subject = m.subject(ownerNickname)
  const cancelled = m.cancelled(titles.length)

  const text = plainText([
    t.hiGuest,
    '',
    m.textIntro(ownerNickname, cancelled),
    ...titles.map(title => `- ${title}`),
    '',
    m.nothingToDo,
  ], t.tagline)

  const list = titles
    .map(title => `<div style="font-family:${serif};font-size:18px;line-height:1.4;color:${c.cream};padding:4px 0;">${escapeHtml(title)}</div>`)
    .join('')

  const html = renderEmail({
    language,
    tagline: t.tagline,
    subject,
    preview: m.preview(titles.length),
    heading: toHtml(m.heading),
    intro: toHtml(m.intro(ownerNickname, cancelled)),
    details: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${c.line};border-radius:12px;background:${c.header};"><tr><td align="center" style="padding:14px 18px;">${list}</td></tr></table>`,
    note: toHtml(m.nothingToDo),
    footer: toHtml(m.footer),
  })

  return { subject, text, html }
}
