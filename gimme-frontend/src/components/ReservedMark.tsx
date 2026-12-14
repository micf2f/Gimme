import { useTranslation } from 'react-i18next'
import { LockClosedIcon, PaperAirplaneIcon } from '@heroicons/react/24/solid'
import { useAppSettings } from '../theme/settingsContext.ts'

// "Reserved", one look per theme; sizes, positions and photo dimming live in index.css ("Reserved wishes")

/** Short line under the price, in the theme's voice (reservedNote.<theme>, else the default status) */
export function ReservedNote() {
  const { t } = useTranslation()
  const { theme } = useAppSettings()
  return <span className='reserved-note mt-1 block text-xs font-medium sm:text-[13px]'>{t([`reservedNote.${theme}`, 'status.reserved'])}</span>
}

/** Mark on the photo (reservedBadge.<theme>, else the theme's status word) */
export function ReservedBadge() {
  const { t } = useTranslation()
  const { theme } = useAppSettings()
  const label = t([`reservedBadge.${theme}`, `status.${theme}.reserved`, 'status.reserved'])

  switch (theme) {
    case 'pink':
      // "taken!" written across the polaroid in pink marker, with a hand-drawn swoosh
      return (
        <span className='reserved-badge' aria-hidden='true'>
          {label}
          <svg viewBox='0 0 120 14' preserveAspectRatio='none'>
            {/* white outline under the pink stroke, matching the outlined text */}
            <path d='M4 9 C30 3 70 13 116 5' fill='none' stroke='#fff' strokeWidth='4.5' strokeLinecap='round' />
            <path d='M4 9 C30 3 70 13 116 5' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' />
          </svg>
        </span>
      )
    case 'sky':
      // Blue bar along the bottom of the photo: the gift is already "flying" to you
      return (
        <span className='reserved-badge' aria-hidden='true'>
          <PaperAirplaneIcon />
          {label}
        </span>
      )
    case 'burgundy':
      // Gold satin ribbon across the photo's top-right corner
      return (
        <span className='reserved-badge' aria-hidden='true'>
          <span>{label}</span>
        </span>
      )
    case 'strict':
      return (
        <span className='reserved-badge' aria-hidden='true'>
          <span>
            <LockClosedIcon className='size-3.5' />
            {label}
          </span>
        </span>
      )
    case 'neon':
      // Code tag with editor-style colours: cyan brackets, magenta tag name
      return (
        <span className='reserved-badge' aria-hidden='true'>
          <span className='rb-bracket'>&lt;</span>
          <span className='rb-name'>{label}</span>
          <span className='rb-bracket'> /&gt;</span>
        </span>
      )
    case 'mono':
      return (
        <span className='reserved-badge' aria-hidden='true'>
          {label}
          {/* thick custom check so it reads clearly on the black label */}
          <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3.6' strokeLinecap='round' strokeLinejoin='round'>
            <path d='M4.5 12.5l5 5L19.5 7' />
          </svg>
        </span>
      )
    case 'cat':
      // Charcoal "Claimed" tag (her black fur) with a white paw print
      return (
        <span className='reserved-badge' aria-hidden='true'>
          <svg viewBox='0 0 24 24' fill='currentColor'>
            <ellipse cx='12' cy='16' rx='5.2' ry='4.3' />
            <ellipse cx='5.6' cy='10.6' rx='2' ry='2.5' transform='rotate(-20 5.6 10.6)' />
            <ellipse cx='9.6' cy='6.4' rx='2' ry='2.6' transform='rotate(-6 9.6 6.4)' />
            <ellipse cx='14.4' cy='6.4' rx='2' ry='2.6' transform='rotate(6 14.4 6.4)' />
            <ellipse cx='18.4' cy='10.6' rx='2' ry='2.5' transform='rotate(20 18.4 10.6)' />
          </svg>
          {label}
        </span>
      )
    default:
      // Confetti, Matcha: the words only
      return <span className='reserved-badge' aria-hidden='true'>{label}</span>
  }
}
