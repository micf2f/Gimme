import { Suspense, useEffect } from 'react'
import ErrorBoundary from '../components/ErrorBoundary.tsx'
import Header from '../components/Header.tsx'
import { Outlet, useLocation } from 'react-router'

/**
 * Global app shell.
 * Spacing scale (mobile → tablet → desktop):
 *   side gutters  16px → 24px → 32px   (px-4 sm:px-6 lg:px-8)
 *   main padding  16px → 24px → 40px   (py-4 sm:py-6 lg:py-10)
 *   max width     1280px               (max-w-7xl)
 *   base text     15px → 16px
 * Fonts and colors come from the active theme tokens (see index.css).
 */
const containerClass = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8'

export default function Layout() {
  const { pathname } = useLocation()

  // Each page opens at the top (the router keeps the old scroll position otherwise)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className='relative flex min-h-dvh flex-col font-body text-[15px] leading-relaxed text-text antialiased sm:text-base'>
      <div className='app-bg' aria-hidden='true' />
      <Header />
      <main className={`${containerClass} flex-1 py-4 sm:py-6 lg:py-10`}>
        {/* A crashing page shows the themed 500 page; key resets it when the route changes */}
        <ErrorBoundary key={pathname}>
          {/* While a page's code downloads (first visit only) the header stays and the page area is empty */}
          <Suspense>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}
