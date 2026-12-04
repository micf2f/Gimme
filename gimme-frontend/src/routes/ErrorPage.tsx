import { HomeIcon } from '@heroicons/react/24/solid'
import { useNavigate } from 'react-router'
import Button, { ButtonLink } from '../components/ui/Button.tsx'

type ErrorCode = 404 | 500

const texts: Record<ErrorCode, { title: string, description: string }> = {
  404: {
    title: 'Page not found',
    description: 'This page doesn’t exist or was moved. Check the link, or go back to where you were.',
  },
  500: {
    title: 'Something went wrong',
    description: 'Gimme ran into an unexpected problem while showing this page. Go back, or reload the page and try again.',
  },
}

/** Big error number in each theme's own lettering. Sizes: phone 72px, tablet 104px, desktop 136px */
const codeClass
  = 'font-display text-[72px] leading-none text-accent sm:text-[104px] lg:text-[136px] '
    + 'mono:font-normal mono:text-text strict:font-semibold strict:tracking-tight strict:text-text '
    + 'neon:font-black neon:bg-linear-to-r neon:from-cyan-400 neon:to-fuchsia-500 neon:bg-clip-text neon:text-transparent '
    + 'funny:font-bold funny:-rotate-3 funny:[text-shadow:4px_4px_0_#2b2350] '
    + 'forest:font-normal forest:tracking-[0.12em] sky:font-bold cat:font-bold burgundy:font-normal burgundy:text-gold burgundy:text-[92px] sm:burgundy:text-[130px] lg:burgundy:text-[168px]'

const titleClass
  = 'text-2xl leading-tight sm:text-3xl lg:text-4xl mono:font-normal sky:font-bold cat:font-bold strict:font-semibold neon:font-bold neon:uppercase neon:tracking-wide '
    + 'funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.16em] forest:text-xl lg:forest:text-2xl burgundy:font-normal burgundy:text-4xl lg:burgundy:text-5xl'

/**
 * Error screen in the current theme: 404 for unknown routes, 500 when a page crashed (see ErrorBoundary).
 * "Go back" returns to the previous route; when the page was opened directly (no app history) it goes home.
 */
export default function ErrorPage({ code = 404, title, description }: {
  code?: ErrorCode
  /** Override the default wording (e.g. "This wishlist doesn't exist") */
  title?: string
  description?: string
}) {
  const navigate = useNavigate()
  title ??= texts[code].title
  description ??= texts[code].description

  // React Router keeps its own history index; 0 means this is the first page of the visit
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0

  return (
    <section className='flex flex-col items-center py-10 text-center sm:py-16 lg:py-20' aria-labelledby='error-title'>
      <p className={codeClass} aria-hidden='true'>{code}</p>
      <span className='sr-only'>{`Error ${code}`}</span>

      <h1 id='error-title' className={`mt-4 ${titleClass}`}>{title}</h1>
      <p className='mt-3 max-w-md text-muted lg:max-w-lg lg:text-lg'>{description}</p>

      <div className='mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row'>
        <Button onClick={() => (canGoBack ? navigate(-1) : navigate('/', { replace: true }))}>
          {/* custom arrow with a thicker stroke than the heroicon */}
          <svg className='size-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3.2' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
            <path d='M19 12H5M11 6l-6 6 6 6' />
          </svg>
          Go back
        </Button>
        <ButtonLink to='/' variant='secondary'>
          <HomeIcon className='size-4' aria-hidden='true' />
          Home
        </ButtonLink>
      </div>
    </section>
  )
}
