/**
 * Every word the emails say, in English. ru.ts / uk.ts have the same shape (`EmailTexts`), checked by TypeScript.
 * Formatting inside the strings: "\n" = line break, **text** = bold (both turned into HTML by the templates;
 * the plain-text version just drops the asterisks). Names inside are plain text: the templates escape them.
 */
export const en = {
  locale: 'en-US',
  tagline: 'wishlists made simple',
  hi: (nickname: string) => `Hi ${nickname},`,
  hiGuest: 'Hi!',
  oneHour: '1 hour',
  oneDay: '24 hours',
  linkNote: (validFor: string) => `The link works once and is valid for **${validFor}**.`,
  openOwnerWishlist: (owner: string) => `Open ${owner}’s wishlist`,
  wishlistLine: (link: string) => `The wishlist: ${link}`,
  reservedFooter: 'You got this email because you reserved this gift on Gimme.',

  card: {
    fromList: (owner: string) => `from ${owner}’s wishlist`,
    fromYourList: 'from your wishlist',
    price: 'Price',
    whereToBuy: 'Where to buy it',
    link: 'Link',
    showInShop: 'Show in shop',
    altLink: 'Alternative link',
    note: 'Note',
    updated: 'Updated',
    newPhoto: 'New photo',
    photoRemoved: 'Photo removed',
    priceRemoved: 'Price removed',
    altLinkRemoved: 'Alternative link removed',
    noteRemoved: 'Note removed',
  },

  passwordReset: {
    subject: 'Reset your Gimme password',
    preview: (validFor: string) => `Set a new password for your Gimme account. The link is valid for ${validFor}.`,
    heading: 'Forgot your password?',
    intro: (nickname: string) => `Hi ${nickname}, no worries, it happens.\nTap the button below to choose a new password.`,
    button: 'Set a new password',
    footer: 'If you didn’t ask for a new password, just ignore this email.\nYour current password stays the same.',
    text: (validFor: string) => [
      'We got a request to reset the password for your Gimme account.',
      `Open this link to set a new one (valid for ${validFor}):`,
    ],
    textIgnore: 'If you didn’t ask for this, you can safely ignore this email. Your password won’t change.',
  },

  verifyEmail: {
    subject: 'Confirm your email for Gimme notifications',
    preview: (validFor: string) => `One click and you’ll know when your wishes get reserved. The link is valid for ${validFor}.`,
    heading: 'Confirm your email',
    intro: (nickname: string) => `Hi ${nickname}! Confirm this email and we’ll let you know\nwhen someone reserves one of your wishes or cancels a reservation.\nWe never tell you who it was.`,
    button: 'Confirm email',
    footer: 'If you didn’t turn on notifications, just ignore this email.\nNothing will change.',
    text: (validFor: string) => [
      'You turned on email notifications on Gimme. Once you confirm this email, we’ll let you know',
      'when someone reserves one of your wishes or cancels a reservation (never who it was).',
      '',
      `Open this link to confirm (valid for ${validFor}):`,
    ],
    textIgnore: 'If you didn’t ask for this, just ignore this email. Nothing will change.',
  },

  confirmReservation: {
    subject: (title: string) => `Confirm your reservation: ${title}`,
    preview: (title: string, validFor: string) => `One click to reserve “${title}”. The link is valid for ${validFor}.`,
    heading: 'Confirm your reservation',
    intro: 'You’re one click away from reserving this gift.\nUntil you confirm, someone else can still take it.',
    button: 'Confirm reservation',
    footer: 'If you didn’t ask for this, just ignore this email.\nNothing will be reserved.',
    textIntro: 'You asked to reserve this gift on Gimme:',
    textOpen: (validFor: string) => `Open this link to confirm (valid for ${validFor}):`,
    textOutro: [
      'Until you confirm, someone else can still reserve it.',
      'If you didn’t ask for this, just ignore this email. Nothing will be reserved.',
    ],
  },

  reserved: {
    subject: (title: string) => `Reserved for you: ${title}`,
    preview: (title: string, owner: string) => `“${title}” is reserved for you. ${owner} won’t find out who.`,
    heading: 'It’s reserved for you!',
    intro: (owner: string) => `${owner} will see that this gift is taken,\nbut never by whom. It stays a surprise.`,
    button: 'Cancel reservation',
    note: 'Changed your mind? The button frees the gift for someone else.\nIt works any time, as long as you keep this email.',
    footer: 'Keep this email: it’s the only way to cancel the reservation.',
    textIntro: 'Done! This gift is now reserved for you:',
    textSurprise: (owner: string) => `${owner} will see that it’s reserved, but never by whom. It stays a surprise.`,
    textCancel: 'Changed your mind? Cancel the reservation here, so someone else can take it:',
    textKeep: 'Keep this email: it’s the only way to cancel.',
  },

  wishUpdated: {
    parts: {
      photo: 'the photo',
      price: 'the price',
      url: 'the shop link',
      altUrl: 'the alternative link',
      note: 'the note',
    },
    /** "the price and the note" */
    joinParts: (names: string[]) =>
      names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '',
    subject: (title: string) => `A wish you reserved was updated: ${title}`,
    preview: (owner: string, what: string) => `${owner} changed ${what}. Your reservation stays as it is.`,
    heading: 'A wish you reserved was updated',
    intro: (owner: string, what: string) => `${owner} changed ${what}.\nYour reservation stays as it is.`,
    note: 'Changed your mind? Use the cancel button\nin your “Reserved for you” email.',
    textIntro: (owner: string, what: string) => `${owner} updated a wish you reserved. What changed: ${what}.`,
    textStays: 'Your reservation stays as it is.',
    textCancel: 'Changed your mind? Use the cancel link from your “Reserved for you” email.',
  },

  wishRemoved: {
    subject: (title: string) => `A wish you reserved was removed: ${title}`,
    preview: (title: string) => `“${title}” was removed from the wishlist. Your reservation is cancelled.`,
    heading: 'A wish you reserved was removed',
    intro: (owner: string) => `${owner} removed this wish from their list,\nso your reservation is cancelled.`,
    button: (owner: string) => `See ${owner}’s other wishes`,
    note: 'There’s nothing you need to do.\nMaybe another wish from the list would make a lovely gift?',
    textIntro: (owner: string) => `${owner} removed a wish you reserved from their wishlist, so your reservation is cancelled:`,
    textOutro: 'There’s nothing you need to do. Maybe another wish from the list would make a lovely gift?',
  },

  wishlistDeleted: {
    subject: (owner: string) => `${owner}’s wishlist was deleted`,
    cancelled: (count: number): string => count > 1 ? 'your reservations are cancelled' : 'your reservation is cancelled',
    preview: (count: number) => `${count > 1 ? 'Your reservations are' : 'Your reservation is'} cancelled. There’s nothing you need to do.`,
    heading: 'This wishlist was deleted',
    intro: (owner: string, cancelled: string) => `${owner} deleted their wishlist,\nso ${cancelled}.`,
    textIntro: (owner: string, cancelled: string) => `${owner} deleted their Gimme wishlist, so ${cancelled}:`,
    nothingToDo: 'There’s nothing you need to do.',
    footer: 'You got this email because you reserved a gift on Gimme.',
  },

  ownerReserved: {
    subject: (title: string) => `One of your wishes was reserved: ${title}`,
    preview: (title: string) => `Someone reserved “${title}”. Who? That’s the surprise.`,
    heading: 'Your wish was reserved!',
    intro: 'Someone is getting this gift for you.\nWe won’t tell you who, so it stays a surprise.',
    textIntro: 'Good news! Someone reserved this wish from your list:',
    textSurprise: 'We don’t tell you who it was, so it stays a surprise.',
  },

  ownerCancelled: {
    subject: (title: string) => `A reservation was cancelled: ${title}`,
    preview: (title: string) => `“${title}” is free again. Your friends can reserve it.`,
    heading: 'A reservation was cancelled',
    intro: 'This wish is free again,\nso your friends can reserve it.',
    textIntro: 'A reservation on this wish from your list was cancelled:',
    textFree: 'The wish is free again, so your friends can reserve it.',
  },

  owner: {
    button: 'Open my wishlist',
    wishlistLine: (link: string) => `Your wishlist: ${link}`,
    footer: 'You get these emails because notifications are on.\nTurn them off any time in the menu on Gimme.',
  },
}

export type EmailTexts = typeof en
