import type { ThemeId } from './themes.ts'

/**
 * Wording of the status label in the wish details, in each theme's voice
 * (matches the reserved badges/notes in ReservedMark.tsx: Rose "taken!", Cloudy "On its way", …).
 */
export const statusLabels: Record<ThemeId, { reserved: string, free: string }> = {
  mono: { reserved: 'Reserved', free: 'Available' },
  pink: { reserved: 'Taken ♥', free: 'Still free' },
  funny: { reserved: 'Taken!', free: 'Up for grabs' },
  strict: { reserved: 'Reserved', free: 'Available' },
  neon: { reserved: 'status: reserved', free: 'status: free' },
  forest: { reserved: 'Reserved', free: 'Available' },
  sky: { reserved: 'On its way', free: 'Still free' },
  burgundy: { reserved: 'Reserved', free: 'Available' },
  cat: { reserved: 'Claimed', free: 'Still free' },
}
