import { Navigate, Outlet } from 'react-router'
import { useAuth } from './authContext.ts'

function PageLoader() {
  return (
    <div className='flex justify-center py-24' role='status' aria-label='Loading'>
      <span className='size-8 animate-spin rounded-full border-2 border-border border-t-accent' />
    </div>
  )
}

/** Pages for logged-in users only. Guests (and users who just logged out) go to the preview page. */
export function RequireAuth() {
  const { status } = useAuth()
  if (status === 'loading') return <PageLoader />
  return status === 'authenticated' ? <Outlet /> : <Navigate to='/' replace />
}

/** Pages for guests only (preview, login, register…). Logged-in users go straight to their wishlist. */
export function GuestOnly() {
  const { status } = useAuth()
  if (status === 'loading') return <PageLoader />
  return status === 'guest' ? <Outlet /> : <Navigate to='/wishlist' replace />
}
