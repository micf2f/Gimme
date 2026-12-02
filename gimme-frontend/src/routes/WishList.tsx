import { useCallback, useEffect, useState } from 'react'
import { PlusIcon } from '@heroicons/react/24/solid'
import { itemsApi, type Item } from '../api/items.ts'
import { shareUrl, wishlistApi, type Wishlist } from '../api/wishlist.ts'
import { useAuth } from '../auth/authContext.ts'
import ItemDialog from '../components/items/ItemDialog.tsx'
import ShareButton from '../components/ShareButton.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import WishItem from '../components/WishItem.tsx'
import { useAppSettings } from '../theme/settingsContext.ts'

type Dialog = { kind: 'add' } | { kind: 'item', id: string } | null

type ItemsState =
  | { status: 'loading' }
  | { status: 'error', message: string }
  | { status: 'ready', items: Item[], limit: number }

export default function WishList() {
  const { view, themeDef } = useAppSettings()
  // This page is only reachable when logged in (RequireAuth), so the user is always set here
  const { user } = useAuth()
  const ThemeIcon = themeDef.icons.theme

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
  const limit = state.status === 'ready' ? state.limit : 25
  const isFull = items.length >= limit
  // Look the item up on every render, so the dialog always shows the latest version after an edit/reload
  const openItem = dialog?.kind === 'item' ? items.find(item => item.id === dialog.id) : undefined

  const updateItems = (change: (items: Item[]) => Item[]) =>
    setState(current => current.status === 'ready' ? { ...current, items: change(current.items) } : current)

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
      {/* Phone: heading on one line, count + buttons below. Tablet/desktop: all in one row. */}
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
        </div>
      </div>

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
        <div className='mx-auto flex max-w-md flex-col items-center gap-4 rounded-card border border-dashed border-border bg-surface/60 px-6 py-12 text-center sm:py-16 funny:border-2'>
          <ThemeIcon className='size-12 text-accent/60 burgundy:text-gold/70' aria-hidden='true' />
          <div className='flex flex-col gap-1'>
            <p className='font-display text-xl text-text sm:text-2xl mono:font-normal forest:uppercase forest:tracking-[0.12em] forest:text-lg burgundy:font-elegant burgundy:italic'>
              You don’t have any wishes yet
            </p>
            <p className='text-sm text-muted'>Add things you’d love to get, then share the list with friends.</p>
          </div>
          <Button onClick={openAdd}>
            <PlusIcon className='size-5' aria-hidden='true' />
            Add your first wish
          </Button>
        </div>
      )}

      {state.status === 'ready' && items.length > 0 && (
        view === 'list'
          ? (
              <div className='mx-auto flex max-w-3xl flex-col gap-3 sm:gap-4'>
                {items.map(item => <WishItem key={item.id} item={item} view={view} onOpen={openItemDialog} />)}
              </div>
            )
          : (
              // phone: 1 per row, tablet (640–1023px): 2, desktop: 4–5
              <div className='columns-1 gap-3 sm:columns-2 sm:gap-4 lg:columns-4 xl:columns-5'>
                {items.map(item => <WishItem key={item.id} item={item} view={view} onOpen={openItemDialog} />)}
              </div>
            )
      )}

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

/** Grey placeholders while the list loads */
function ListSkeleton() {
  return (
    <div className='columns-1 gap-3 sm:columns-2 sm:gap-4 lg:columns-4 xl:columns-5' aria-busy='true' aria-label='Loading wishes'>
      {[1.2, 0.8, 1, 1.4, 0.9].map((aspect, i) => (
        <div
          key={i}
          style={{ aspectRatio: `1 / ${aspect}` }}
          className='mb-3 animate-pulse break-inside-avoid rounded-card bg-surface-2 sm:mb-4'
        />
      ))}
    </div>
  )
}
