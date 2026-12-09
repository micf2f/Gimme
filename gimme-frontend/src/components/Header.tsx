import { Link } from 'react-router'
import { useAuth } from '../auth/authContext.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import LoginButton from './LoginButton.tsx'
import AccountMenu from './account/AccountMenu.tsx'
import ViewSwitcher from './ViewSwitcher.tsx'
import ThemeSwitcher from './ThemeSwitcher.tsx'
import LanguageSwitcher from './LanguageSwitcher.tsx'

export default function Header() {
  const { status } = useAuth()
  const loggedIn = status === 'authenticated'
  // Not shown while the session is still being checked, so it doesn't flash for logged-in users
  const guest = status === 'guest'
  // A shared wishlist shows the owner's theme: visitors may switch the view, but not the theme
  const { themeLocked } = useAppSettings()

  return (
    <header className='sticky top-0 z-20 border-b border-border bg-surface/80 backdrop-blur-md neon:bg-bg/70 forest:border-transparent forest:bg-accent burgundy:border-gold/25 burgundy:bg-bg/80'>
      <div className='mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8'>
        {/* "/" shows the preview to guests and redirects logged-in users to their wishlist */}
        {/* Logo = the favicon, the same in every theme (user's choice); the word keeps each theme's style */}
        <Link to='/' className='flex shrink-0 items-center gap-2 sm:gap-2.5'>
          <img src='/favicon.svg' alt='' className='size-7 shrink-0 sm:size-8' />
          <span
            className='font-display text-2xl leading-none text-accent sm:text-3xl mono:font-normal mono:text-text strict:font-semibold strict:tracking-tight strict:text-text neon:font-black neon:tracking-wider neon:uppercase neon:bg-linear-to-r neon:from-cyan-400 neon:to-fuchsia-500 neon:bg-clip-text neon:text-transparent funny:font-bold funny:-rotate-2 forest:font-normal forest:uppercase forest:tracking-[0.16em] sm:forest:tracking-[0.28em] forest:text-accent-contrast sky:font-bold cat:font-bold burgundy:font-normal burgundy:text-gold burgundy:text-[1.7rem] sm:burgundy:text-4xl burgundy:leading-normal burgundy:pt-1'
          >
            Gimme!
          </span>
        </Link>
        <div className='flex items-center gap-1.5 sm:gap-3'>
          {(loggedIn || themeLocked) && <ViewSwitcher />}
          {/* Logged out only (the account menu has it otherwise); a shared wishlist is shown in the owner's language */}
          {guest && !themeLocked && <LanguageSwitcher />}
          {!themeLocked && <ThemeSwitcher />}
          {guest && <LoginButton />}
          {loggedIn && <AccountMenu />}
        </div>
      </div>
    </header>
  )
}
