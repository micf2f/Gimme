import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '../api/client.ts'
import type { Item } from '../api/items.ts'
import { shareApi, type SharedWishlist } from '../api/share.ts'
import ItemDialog from '../components/items/ItemDialog.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { EmptyState, ListSkeleton, WishGrid, WishlistHeading } from '../components/wishlist/WishlistParts.tsx'
import { useAppSettings } from '../theme/settingsContext.ts'
import ErrorPage from './ErrorPage.tsx'

type State =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error', message: string }
  | { status: 'ready', wishlist: SharedWishlist }

/** What a guest sees through a share link: read-only, in the owner's theme. Works logged in or not. */
export default function SharedWishList() {
  const { slug = '' } = useParams()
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

  const [openId, setOpenId] = useState<string | null>(null)
  const closeDialog = useCallback(() => setOpenId(null), [])

  if (state.status === 'not-found') {
    return (
      <ErrorPage
        code={404}
        title='Wishlist not found'
        description='This link doesn’t lead to a wishlist. Check that it was copied in full, or ask your friend to send it again.'
      />
    )
  }

  const items = state.status === 'ready' ? state.wishlist.items : []
  const openItem = openId ? items.find(item => item.id === openId) : undefined
  const freeCount = items.filter(item => !item.isReserved).length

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

      {state.status === 'ready' && items.length > 0 && (
        <WishGrid items={items} view={view} onOpen={(item: Item) => setOpenId(item.id)} />
      )}

      {openItem && <ItemDialog key={openItem.id} item={openItem} guest onClose={closeDialog} />}
    </section>
  )
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}
