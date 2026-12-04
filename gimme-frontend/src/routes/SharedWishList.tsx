import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client.ts'
import type { Item } from '../api/items.ts'
import { shareApi, type SharedWishlist } from '../api/share.ts'
import { wishlistApi } from '../api/wishlist.ts'
import { useAuth } from '../auth/authContext.ts'
import ItemDialog from '../components/items/ItemDialog.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { AllReserved, EmptyState, ListSkeleton, WishGrid, WishlistHeading } from '../components/wishlist/WishlistParts.tsx'
import WishToolbar from '../components/wishlist/WishToolbar.tsx'
import { useWishFilters } from '../components/wishlist/wishFilters.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import ErrorPage from './ErrorPage.tsx'

type State =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error', message: string }
  | { status: 'ready', wishlist: SharedWishlist }

/** Remounts per link, so every wishlist opens with default sort/filters and no leftovers from the previous one */
export default function SharedWishListRoute() {
  const { slug = '' } = useParams()
  return <SharedWishList key={slug} slug={slug} />
}

/** What a guest sees through a share link: read-only, in the owner's theme. Works logged in or not. */
function SharedWishList({ slug }: { slug: string }) {
  const { view, setThemeOverride } = useAppSettings()

  const [state, setState] = useState<State>({ status: 'loading' })
  const load = useCallback(async () => {
    try {
      setState({ status: 'ready', wishlist: await shareApi.get(slug) })
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setState({ status: 'not-found' })
      } else {
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Something went wrong' })
      }
    }
  }, [slug])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is only set after the request finishes
    void load()
  }, [load])

  // The owner's theme while this page is open; the visitor's own theme comes back on leaving
  const ownerTheme = state.status === 'ready' ? state.wishlist.theme : null
  useEffect(() => {
    if (!ownerTheme) return
    setThemeOverride(ownerTheme)
    return () => setThemeOverride(null)
  }, [ownerTheme, setThemeOverride])

  // The owner opened their own share link (to see what friends see): fine, but no reserving.
  // Asks for the own wishlist (with a session refresh if needed) instead of trusting the public response.
  const { status: authStatus } = useAuth()
  const [ownSlug, setOwnSlug] = useState<string | null>(null)
  useEffect(() => {
    if (authStatus !== 'authenticated') return
    let cancelled = false
    wishlistApi.getMine()
      .then((mine) => {
        if (!cancelled) setOwnSlug(mine.shareSlug)
      })
      .catch(() => {
        // Unknown: the backend refuses owners anyway (step 4)
      })
    return () => {
      cancelled = true
    }
  }, [authStatus])
  const isOwnList = authStatus === 'authenticated' && ownSlug === slug

  const [openId, setOpenId] = useState<string | null>(null)
  const closeDialog = useCallback(() => setOpenId(null), [])

  const items = useMemo(() => state.status === 'ready' ? state.wishlist.items : [], [state])
  const filters = useWishFilters(items)
  const openItem = openId ? items.find(item => item.id === openId) : undefined
  const freeCount = items.filter(item => !item.isReserved).length

  if (state.status === 'not-found') {
    return (
      <ErrorPage
        code={404}
        title='Wishlist not found'
        description='This link doesn’t lead to a wishlist. Check that it was copied in full, or ask your friend to send it again.'
      />
    )
  }

  return (
    <section>
      {/* While loading the nickname is unknown: keep the row's height with an invisible placeholder */}
      {state.status === 'ready'
        ? (
            <WishlistHeading nickname={state.wishlist.ownerNickname}>
              {items.length > 0 && (
                <p className='text-sm text-muted'>
                  {freeCount === items.length
                    ? plural(items.length, 'wish', 'wishes')
                    : `${freeCount} of ${plural(items.length, 'wish', 'wishes')} still free`}
                </p>
              )}
            </WishlistHeading>
          )
        : <div className='mb-4 h-10 sm:mb-6 lg:mb-8' aria-hidden='true' />}

      {state.status === 'loading' && <ListSkeleton />}

      {state.status === 'error' && (
        <div className='mx-auto flex max-w-md flex-col gap-3'>
          <FormAlert>{state.message}</FormAlert>
          <Button
            variant='secondary'
            onClick={() => {
              setState({ status: 'loading' })
              void load()
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && items.length === 0 && (
        <EmptyState
          title='No wishes here yet'
          text={`${state.wishlist.ownerNickname} hasn’t added anything yet. Check back later!`}
        />
      )}

      {state.status === 'ready' && isOwnList && (
        <div className='mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-border bg-surface-2 px-4 py-3 text-sm text-muted sm:mb-5 funny:border-2'>
          <p>This is your wishlist, shown the way your friends see it.</p>
          {/* Hover line is a bottom border, not text-decoration, so it runs under the arrow too */}
          <Link to='/wishlist' className='inline-flex shrink-0 items-center gap-1.5 border-b border-transparent font-medium whitespace-nowrap text-accent hover:border-current burgundy:text-gold'>
            {/* ↖, the mirror of the details' "Show in shop ↗"; drawn by hand to be a little bolder than the heroicon */}
            <svg className='size-3.5 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.6' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
              <path d='M18 18 6 6M6 6h9M6 6v9' />
            </svg>
            Back to my wishlist
          </Link>
        </div>
      )}

      {state.status === 'ready' && items.length > 0 && (
        <>
          <WishToolbar {...filters} />
          {filters.visible.length > 0
            ? <WishGrid items={filters.visible} view={view} onOpen={(item: Item) => setOpenId(item.id)} />
            : <AllReserved onShow={() => filters.setHideReserved(false)} />}
        </>
      )}

      {openItem && (
        <ItemDialog
          key={openItem.id}
          item={openItem}
          guest
          shareSlug={slug}
          ownList={isOwnList}
          onClose={closeDialog}
          onStale={() => void load()}
        />
      )}
    </section>
  )
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}
