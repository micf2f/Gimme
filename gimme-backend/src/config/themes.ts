/** Theme ids, same list as the frontend's `src/theme/themes.ts`. Keep both in sync. */
export const THEMES = ['pink', 'mono', 'strict', 'neon', 'funny', 'forest', 'sky', 'burgundy', 'cat'] as const
export type ThemeId = typeof THEMES[number]

/** "Minimalistic" in the UI. What guests see when the owner never picked a theme (same as the frontend default) */
export const DEFAULT_THEME: ThemeId = 'mono'
