/** Page headings: each theme's weight and lettering (sizes stay with each heading) */
export const headingClass
  = 'mono:font-normal sky:font-bold cat:font-bold strict:font-semibold neon:font-bold neon:uppercase funny:font-bold '
    + 'forest:font-normal forest:uppercase forest:tracking-[0.16em] burgundy:font-normal'

/**
 * The wish name: ONE look in every view, in the theme's display font, 18px on phones, 20px from tablets up.
 * Size-matched by eye: Matcha's tracked capitals one step smaller, Burgundy's Cormorant one step bigger.
 * Clamped / truncated uses also need `title-fit` (index.css) so script fonts keep their tails.
 */
export const wishTitleClass
  = 'font-display text-lg leading-snug font-semibold break-words sm:text-xl '
    + 'mono:font-normal sky:font-bold cat:font-bold pink:font-normal '
    + 'forest:font-normal forest:text-base forest:uppercase forest:tracking-[0.12em] sm:forest:text-lg '
    + 'burgundy:font-elegant burgundy:text-xl burgundy:italic burgundy:font-semibold burgundy:tracking-wide sm:burgundy:text-2xl'

/** The same, smaller on narrow screens: names in the photo / card grid (cards ~110px wide on phones) */
export const wishTitleGridClass
  = 'font-display text-sm leading-snug font-semibold break-words sm:text-base lg:text-xl '
    + 'mono:font-normal sky:font-bold cat:font-bold pink:font-normal pink:text-[13px] sm:pink:text-base lg:pink:text-xl '
    + 'forest:font-normal forest:text-xs forest:uppercase forest:tracking-[0.08em] sm:forest:text-sm lg:forest:text-lg lg:forest:tracking-[0.12em] '
    + 'burgundy:font-elegant burgundy:text-base burgundy:italic burgundy:font-semibold burgundy:tracking-wide sm:burgundy:text-lg lg:burgundy:text-2xl'

/** The same, much bigger: the details dialog (30px phones, 36px from tablets up) */
export const wishTitleLargeClass
  = 'font-display text-3xl leading-tight font-semibold break-words sm:text-4xl '
    + 'mono:font-normal sky:font-bold cat:font-bold pink:font-normal pink:leading-[1.5] '
    + 'forest:font-normal forest:text-2xl forest:uppercase forest:tracking-[0.12em] sm:forest:text-3xl '
    + 'burgundy:font-elegant burgundy:text-4xl burgundy:italic burgundy:font-semibold burgundy:tracking-wide sm:burgundy:text-5xl'
