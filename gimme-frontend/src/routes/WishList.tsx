import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PlusIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../api/client.ts'
import { itemsApi, type Item } from '../api/items.ts'
import { shareUrl } from '../api/wishlist.ts'
import { useAuth } from '../auth/authContext.ts'
import ItemDialog from '../components/items/ItemDialog.tsx'
import ShareButton from '../components/ShareButton.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import { EmptyState, ListSkeleton, LoadError, WishGrid, WishlistHeading } from '../components/wishlist/WishlistParts.tsx'
import { errorText } from '../i18n/messages.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import { useMyWishlist } from '../utils/useMyWishlist.ts'

type Dialog = { kind: 'add' } | { kind: 'item', id: string } | null

type ItemsState =
  | { status: 'loading' }
  | { status: 'error', message: string }
  | { status: 'ready', items: Item[], limit: number }

export default function WishList() {
  const { t } = useTranslation()
  const { view } = useAppSettings()
  const { user } = useAuth()
  // Only for the share link
  const wishlist = useMyWishlist()

  const [state, setState] = useState<ItemsState>({ status: 'loading' })
  const loadItems = useCallback(async () => {
    try {
      const { items, limit } = await itemsApi.list()
      setState({ status: 'ready', items, limit })
    } catch (error) {
      setState({ status: 'error', message: errorText(error) })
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
  // Looked up on every render: the dialog shows the latest version after an edit / reload
  const openItem = dialog?.kind === 'item' ? items.find(item => item.id === dialog.id) : undefined

  const updateItems = (change: (items: Item[]) => Item[]) =>
    setState(current => current.status === 'ready' ? { ...current, items: change(current.items) } : current)

  // Drag-and-drop: the new order shows at once and saves in the background; only the newest save's answer counts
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
      setReorderError(error instanceof Error ? error.message : t('wishlist.reorderFailed'))
      // 409: the list changed elsewhere, so load the real one; otherwise put the old order back
      if (error instanceof ApiError && error.status === 409) void loadItems()
      else updateItems(() => before)
    }
  }

  const openItemDialog = (item: Item) => setDialog({ kind: 'item', id: item.id })
  const openAdd = () => setDialog({ kind: 'add' })

  // The twin of the Share button next to it
  const addButton = (
    <button
      type='button'
      onClick={openAdd}
      disabled={isFull}
      aria-label={t('wishlist.add')}
      title={isFull ? t('wishlist.full', { limit }) : t('wishlist.add')}
      className='inline-flex size-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-muted transition-colors hover:border-accent/50 hover:bg-surface-2 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 funny:border-2'
    >
      {/* Heroicons' plus is thin: this one matches the solid Share icon */}
      <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' className='size-4' aria-hidden='true'>
        <path d='M12 4.5v15M4.5 12h15' />
      </svg>
    </button>
  )

  return (
    <section>
      <WishlistHeading nickname={user?.nickname}>
        {state.status === 'ready' && (
          <p className='text-sm text-muted' title={t('wishlist.countTitle', { limit })}>
            {t('wishlist.count', { count: items.length, limit })}
          </p>
        )}
        {state.status === 'ready' && items.length > 0 && addButton}
        <ShareButton url={wishlist ? shareUrl(wishlist) : null} />
      </WishlistHeading>

      {state.status === 'loading' && <ListSkeleton />}

      {state.status === 'error' && (
        <LoadError
          message={state.message}
          onRetry={() => {
            setState({ status: 'loading' })
            void loadItems()
          }}
        />
      )}

      {state.status === 'ready' && items.length === 0 && (
        <EmptyState title={t('wishlist.emptyTitle')} text={t('wishlist.emptyText')}>
          <Button onClick={openAdd}>
            <PlusIcon className='size-5' aria-hidden='true' />
            {t('wishlist.addFirst')}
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
