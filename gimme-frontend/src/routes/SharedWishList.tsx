import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client.ts'
import type { Item } from '../api/items.ts'
import { shareApi, type SharedWishlist } from '../api/share.ts'
import { useAuth } from '../auth/authContext.ts'
import ItemDialog from '../components/items/ItemDialog.tsx'
import { AllReserved, EmptyState, ListSkeleton, LoadError, WishGrid, WishlistHeading } from '../components/wishlist/WishlistParts.tsx'
import WishToolbar from '../components/wishlist/WishToolbar.tsx'
import { useWishFilters } from '../components/wishlist/wishFilters.ts'
import { errorText } from '../i18n/messages.ts'
import { useAppSettings, useOwnerLook } from '../theme/settingsContext.ts'
import { useMyWishlist } from '../utils/useMyWishlist.ts'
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

/** What a guest sees through a share link: read-only, in the owner's theme and language. Works logged in or not. */
function SharedWishList({ slug }: { slug: string }) {
  const { t } = useTranslation()
  const { view } = useAppSettings()

  const [state, setState] = useState<State>({ status: 'loading' })
  const load = useCallback(async () => {
    try {
      setState({ status: 'ready', wishlist: await shareApi.get(slug) })
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setState({ status: 'not-found' })
      } else {
        setState({ status: 'error', message: errorText(error) })
      }
    }
  }, [slug])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is only set after the request finishes
    void load()
  }, [load])

  // The owner opening their own link (to see what friends see): no reserving (the backend refuses it too)
  const { status: authStatus } = useAuth()
  const loggedIn = authStatus === 'authenticated'
  const mine = useMyWishlist(loggedIn)
  const isOwnList = loggedIn && mine?.shareSlug === slug

  // The owner's theme and language, so the page reads like the owner's emails. Not the language on the owner's own
  // list: there it follows the account menu (the language loaded with the page would go stale after a switch).
  const ready = state.status === 'ready' ? state.wishlist : null
  useOwnerLook(ready?.theme ?? null, ready && !isOwnList ? ready.language : null)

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
        title={t('errors.wishlistNotFound')}
        description={t('shared.notFoundText')}
      />
    )
  }

  return (
    <section>
      {/* The nickname isn't known while loading: an empty row keeps the height */}
      {state.status === 'ready'
        ? (
            <WishlistHeading nickname={state.wishlist.ownerNickname}>
              {items.length > 0 && (
                <p className='text-sm text-muted'>
                  {freeCount === items.length
                    ? t('shared.wishes', { count: items.length })
                    : t('shared.free', { free: freeCount, count: items.length })}
                </p>
              )}
            </WishlistHeading>
          )
        : <div className='mb-4 h-10 sm:mb-6 lg:mb-8' aria-hidden='true' />}

      {state.status === 'loading' && <ListSkeleton />}

      {state.status === 'error' && (
        <LoadError
          message={state.message}
          onRetry={() => {
            setState({ status: 'loading' })
            void load()
          }}
        />
      )}

      {state.status === 'ready' && items.length === 0 && (
        <EmptyState
          title={t('shared.emptyTitle')}
          text={t('shared.emptyText', { nickname: state.wishlist.ownerNickname })}
        />
      )}

      {state.status === 'ready' && isOwnList && (
        <div className='mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-border bg-surface-2 px-4 py-3 text-sm text-muted sm:mb-5 funny:border-2'>
          <p>{t('shared.ownBanner')}</p>
          {/* Hover line is a bottom border, not text-decoration, so it runs under the arrow too */}
          <Link to='/wishlist' className='inline-flex shrink-0 items-center gap-1.5 border-b border-transparent font-medium whitespace-nowrap text-accent hover:border-current burgundy:text-gold'>
            {/* ↖, the mirror of "Show in shop ↗", a little bolder than the heroicon */}
            <svg className='size-3.5 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.6' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
              <path d='M18 18 6 6M6 6h9M6 6v9' />
            </svg>
            {t('shared.backToMine')}
          </Link>
        </div>
      )}

      {state.status === 'ready' && items.length > 0 && (
        <>
          <WishToolbar {...filters} />
          {filters.visible.length > 0
            ? <WishGrid items={filters.visible} view={view} onOpen={(item: Item) => setOpenId(item.id)} />
            : <AllReserved currency={filters.currency} onShow={() => filters.setHideReserved(false)} />}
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
