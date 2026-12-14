import { useEffect, useState } from 'react'
import { wishlistApi, type Wishlist } from '../api/wishlist.ts'

/** The logged-in user's wishlist (for its share link); null until loaded or when it can't be */
export function useMyWishlist(enabled = true) {
  const [wishlist, setWishlist] = useState<Wishlist | null>(null)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    wishlistApi.getMine()
      .then((mine) => {
        if (!cancelled) setWishlist(mine)
      })
      .catch(() => {
        // the share link just stays unavailable; a lost session is handled by the API client
      })
    return () => {
      cancelled = true
    }
  }, [enabled])
  return wishlist
}
