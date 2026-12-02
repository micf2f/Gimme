import { useEffect, useState } from 'react'
import { shareUrl, wishlistApi, type Wishlist } from '../api/wishlist.ts'
import { useAuth } from '../auth/authContext.ts'
import ShareButton from '../components/ShareButton.tsx'
import WishItem from '../components/WishItem.tsx'
import { mockWishes } from '../data/mockWishes.ts'
import { useAppSettings } from '../theme/settingsContext.ts'

export default function WishList() {
  const { view, themeDef } = useAppSettings()
  // This page is only reachable when logged in (RequireAuth), so the user is always set here
  const { user } = useAuth()
  const ThemeIcon = themeDef.icons.theme

  // Real wishlist from the backend (for now only used for the share link; items are still mocked)
  const [wishlist, setWishlist] = useState<Wishlist | null>(null)
  useEffect(() => {
    let cancelled = false
    wishlistApi.getMine()
      .then((data) => {
        if (!cancelled) setWishlist(data)
      })
      .catch(() => {
        // Share button just stays disabled; a lost session is handled by the auth layer
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section>
      {/* Phone: heading on one line, count + share below. Tablet/desktop: all in one row. */}
      <div className='mb-4 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:mb-8'>
        <div className='flex min-w-0 items-center gap-3'>
          <h2 className='flex min-w-0 items-center gap-2 text-2xl leading-tight sm:text-3xl lg:text-4xl mono:font-normal sky:font-bold strict:font-semibold neon:font-bold neon:uppercase neon:tracking-wide funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.16em] forest:text-xl sm:forest:text-2xl lg:forest:text-3xl burgundy:font-normal burgundy:text-3xl sm:burgundy:text-4xl lg:burgundy:text-5xl'>
            <ThemeIcon className='size-6 text-accent sm:size-7 burgundy:text-gold' aria-hidden='true' />
            {/* One line on phones (long nicknames end with …), wraps normally on bigger screens.
                truncate clips overflow, so py/pr give script fonts (e.g. Pacifico's long f) room for
                their descenders and overhangs; bigger screens don't clip at all */}
            <span className='min-w-0 truncate py-[0.15em] pr-[0.08em] sm:overflow-visible sm:break-words sm:whitespace-normal'>
              {user?.nickname}
              ’s wishlist
            </span>
          </h2>
        </div>
        <div className='flex shrink-0 items-center gap-2 sm:gap-3'>
          <p className='text-sm text-muted'>
            {mockWishes.length}
            {' '}
            wishes
          </p>
          <ShareButton url={wishlist ? shareUrl(wishlist) : null} />
        </div>
      </div>

      {view === 'list'
        ? (
            <div className='mx-auto flex max-w-3xl flex-col gap-3 sm:gap-4'>
              {mockWishes.map(w => <WishItem key={w.id} wish={w} view={view} />)}
            </div>
          )
        : (
            // phone: 1 per row, tablet (640–1023px): 2, desktop: 4–5
            <div className='columns-1 gap-3 sm:columns-2 sm:gap-4 lg:columns-4 xl:columns-5'>
              {mockWishes.map(w => <WishItem key={w.id} wish={w} view={view} />)}
            </div>
          )}
    </section>
  )
}
