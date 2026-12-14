import { Suspense, useEffect } from 'react'
import ErrorBoundary from '../components/ErrorBoundary.tsx'
import Header from '../components/Header.tsx'
import { Outlet, useLocation } from 'react-router'

const containerClass = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8'

export default function Layout() {
  const { pathname } = useLocation()

  // The router keeps the old scroll position otherwise
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className='relative flex min-h-dvh flex-col font-body text-[15px] leading-relaxed text-text antialiased sm:text-base'>
      <div className='app-bg' aria-hidden='true' />
      <Header />
      <main className={`${containerClass} flex-1 py-4 sm:py-6 lg:py-10`}>
        {/* key: a crashed page's 500 resets on the next route */}
        <ErrorBoundary key={pathname}>
          <Suspense>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}
