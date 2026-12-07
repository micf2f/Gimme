import { useCallback, useEffect, useRef, useState } from 'react'
import { PlusIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../api/client.ts'
import { itemsApi, type Item } from '../api/items.ts'
import { shareUrl, wishlistApi, type Wishlist } from '../api/wishlist.ts'
import { useAuth } from '../auth/authContext.ts'
import ItemDialog from '../components/items/ItemDialog.tsx'
import ShareButton from '../components/ShareButton.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { EmptyState, ListSkeleton, WishGrid, WishlistHeading } from '../components/wishlist/WishlistParts.tsx'
import { useAppSettings } from '../theme/settingsContext.ts'

type Dialog = { kind: 'add' } | { kind: 'item', id: string } | null

type ItemsState =
  | { status: 'loading' }
  | { status: 'error', message: string }
  | { status: 'ready', items: Item[], limit: number }

export default function WishList() {
  const { view } = useAppSettings()
  // This page is only reachable when logged in (RequireAuth), so the user is always set here
  const { user } = useAuth()

  // The wishlist itself is only needed for the share link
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

  const [state, setState] = useState<ItemsState>({ status: 'loading' })
  const loadItems = useCallback(async () => {
    try {
      const { items, limit } = await itemsApi.list()
      setState({ status: 'ready', items, limit })
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Something went wrong' })
    }
  }, [])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is only set after the request finishes
    void loadItems()
  }, [loadItems])

  const [dialog, setDialog] = useState<Dialog>(null)
  const closeDialog = useCallback(() => setDialog(null), [])

  const items = state.status === 'ready' ? state.items : []
  const limit = state.status === 'ready' ? state.limit : 30
  const isFull = items.length >= limit
  // Look the item up on every render, so the dialog always shows the latest version after an edit/reload
  const openItem = dialog?.kind === 'item' ? items.find(item => item.id === dialog.id) : undefined

  const updateItems = (change: (items: Item[]) => Item[]) =>
    setState(current => current.status === 'ready' ? { ...current, items: change(current.items) } : current)

  // Drag-and-drop: show the new order at once, save it in the background. Only the newest save's answer
  // counts (fast drags in a row); if saving fails the old order comes back with a message.
  const [reorderError, setReorderError] = useState<string | null>(null)
  const reorderRun = useRef(0)
  const reorder = async (ids: string[]) => {
    const run = ++reorderRun.current
    const before = items
    setReorderError(null)
    updateItems(list => ids.map(id => list.find(item => item.id === id)).filter((item): item is Item => Boolean(item)))
    try {
      const saved = await itemsApi.reorder(ids)
      if (run === reorderRun.current) setState({ status: 'ready', ...saved })
    } catch (error) {
      if (run !== reorderRun.current) return
      setReorderError(error instanceof Error ? error.message : 'Couldn’t save the new order')
      // 409: the list changed elsewhere, so load the real one; otherwise put the old order back
      if (error instanceof ApiError && error.status === 409) void loadItems()
      else updateItems(() => before)
    }
  }

  const openItemDialog = (item: Item) => setDialog({ kind: 'item', id: item.id })
  const openAdd = () => setDialog({ kind: 'add' })

  // Small square icon button, the twin of the Share button next to it (same size, border and hover)
  const addButton = (
    <button
      type='button'
      onClick={openAdd}
      disabled={isFull}
      aria-label='Add wish'
      title={isFull ? `A wishlist holds up to ${limit} wishes. Remove one to add another.` : 'Add wish'}
      className='inline-flex size-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-muted transition-colors hover:border-accent/50 hover:bg-surface-2 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 funny:border-2'
    >
      {/* Drawn by hand: Heroicons' plus is a thin outline, this one matches the weight of the solid Share icon */}
      <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' className='size-4' aria-hidden='true'>
        <path d='M12 4.5v15M4.5 12h15' />
      </svg>
    </button>
  )

  return (
    <section>
      <WishlistHeading nickname={user?.nickname}>
        {state.status === 'ready' && (
          <p className='text-sm text-muted' title={`Up to ${limit} wishes per list`}>
            {items.length}
            {' / '}
            {limit}
            {' '}
            wishes
          </p>
        )}
        {state.status === 'ready' && items.length > 0 && addButton}
        <ShareButton url={wishlist ? shareUrl(wishlist) : null} />
      </WishlistHeading>

      {state.status === 'loading' && <ListSkeleton />}

      {state.status === 'error' && (
        <div className='mx-auto flex max-w-md flex-col gap-3'>
          <FormAlert>{state.message}</FormAlert>
          <Button
            variant='secondary'
            onClick={() => {
              setState({ status: 'loading' })
              void loadItems()
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && items.length === 0 && (
        <EmptyState title='You don’t have any wishes yet' text='Add things you’d love to get, then share the list with friends.'>
          <Button onClick={openAdd}>
            <PlusIcon className='size-5' aria-hidden='true' />
            Add your first wish
          </Button>
        </EmptyState>
      )}

      {reorderError && <div className='mb-4'><FormAlert>{reorderError}</FormAlert></div>}

      {state.status === 'ready' && items.length > 0 && <WishGrid items={items} view={view} onOpen={openItemDialog} onReorder={ids => void reorder(ids)} />}

      {dialog?.kind === 'add' && (
        <ItemDialog
          onClose={closeDialog}
          onCreated={item => updateItems(list => [item, ...list])}
          onStale={() => void loadItems()}
        />
      )}
      {openItem && (
        <ItemDialog
          key={openItem.id}
          item={openItem}
          onClose={closeDialog}
          onUpdated={item => updateItems(list => list.map(existing => existing.id === item.id ? item : existing))}
          onDeleted={id => updateItems(list => list.filter(existing => existing.id !== id))}
          onStale={() => void loadItems()}
        />
      )}
    </section>
  )
}
