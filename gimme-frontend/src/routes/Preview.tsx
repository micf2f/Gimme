import { CheckBadgeIcon, LinkIcon, PlusCircleIcon } from '@heroicons/react/24/solid'
import { ButtonLink } from '../components/ui/Button.tsx'
import { formatPrice, mockWishes } from '../data/mockWishes.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import type { Icon } from '../theme/themes.ts'

const steps: { icon: Icon, title: string, text: string }[] = [
  {
    icon: PlusCircleIcon,
    title: 'Collect your wishes',
    text: 'Save anything you’d love to get: a link, a photo and a price. Up to 25 wishes in one list.',
  },
  {
    icon: LinkIcon,
    title: 'Share one link',
    text: 'Send your list to friends and family. They don’t need an account to open it.',
  },
  {
    icon: CheckBadgeIcon,
    title: 'No double gifts',
    text: 'Friends reserve what they’ll buy, so nobody brings the same thing. You won’t see who, so it stays a surprise.',
  },
]

/** A few mock wishes shown as a collage in the hero */
const showcase = mockWishes.slice(0, 6)

const headingClass
  = 'text-4xl leading-[1.1] sm:text-5xl lg:text-6xl '
    + 'mono:font-normal sky:font-bold cat:font-bold strict:font-semibold strict:tracking-tight neon:font-black neon:uppercase neon:tracking-wide '
    + 'funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.12em] forest:text-3xl sm:forest:text-4xl lg:forest:text-5xl '
    + 'burgundy:font-normal burgundy:text-5xl sm:burgundy:text-6xl lg:burgundy:text-7xl'

export default function Preview() {
  const { themeDef } = useAppSettings()
  const ThemeIcon = themeDef.icons.theme

  return (
    <div className='flex flex-col gap-14 pb-6 sm:gap-20 lg:gap-24'>
      {/* Hero */}
      <section className='grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14'>
        <div className='flex flex-col items-start gap-5 sm:gap-6'>
          <span className='inline-flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-muted sm:text-sm funny:border-2'>
            <ThemeIcon className='size-4 text-accent' aria-hidden='true' />
            Wishlists made simple
          </span>

          <h1 className={headingClass}>
            Get the gifts you
            {' '}
            <span className='text-accent'>actually want</span>
          </h1>

          <p className='max-w-xl text-base text-muted sm:text-lg'>
            Gimme keeps all your wishes in one beautiful list. Share it with the people you love, and they can
            quietly reserve a gift, so there are no duplicates and no awkward guessing.
          </p>

          <div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row'>
            <ButtonLink to='/register'>Create my wishlist</ButtonLink>
            <ButtonLink to='/login' variant='secondary'>I have an account</ButtonLink>
          </div>
          <p className='text-sm text-muted'>Free. Your friends don’t need to sign up.</p>
        </div>

        {/* Collage of example wishes */}
        <div className='relative mx-auto w-full max-w-md sm:max-w-2xl lg:max-w-none' aria-hidden='true'>
          <div className='columns-2 gap-3 sm:columns-3 sm:gap-4'>
            {showcase.map((wish, i) => (
              <div
                key={wish.id}
                data-view='card'
                className={`wish-card relative mb-3 break-inside-avoid overflow-hidden rounded-card border border-border bg-surface shadow-card sm:mb-4 funny:border-2 ${
                  i % 2 ? 'funny:rotate-2' : 'funny:-rotate-2'
                } ${i > 3 ? 'hidden sm:block' : ''}`}
              >
                {/* wish-card / wish-photo / wish-body: hooks for the per-theme card styles in index.css */}
                <div className='wish-photo relative overflow-hidden'>
                  <img
                    src={wish.image}
                    alt=''
                    loading='lazy'
                    style={{ aspectRatio: `1 / ${wish.aspect}` }}
                    className='block w-full bg-surface-2 object-cover'
                  />
                  {i === 1 && (
                    <span className='absolute top-2 left-2 z-[2] rounded-control bg-accent px-2.5 py-1 text-xs font-semibold text-accent-contrast shadow-card'>
                      Reserved
                    </span>
                  )}
                </div>
                <div className='wish-body px-3 py-2'>
                  <p className='truncate text-xs font-semibold text-text sm:text-sm burgundy:font-elegant burgundy:text-[15px] burgundy:italic sm:burgundy:text-base'>{wish.title}</p>
                  <p className='text-xs text-muted'>{formatPrice(wish)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby='how-it-works'>
        <h2
          id='how-it-works'
          className='mb-6 text-center text-2xl sm:mb-8 sm:text-3xl mono:font-normal sky:font-bold cat:font-bold strict:font-semibold neon:font-bold neon:uppercase funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.16em] forest:text-xl burgundy:font-normal burgundy:text-4xl'
        >
          How it works
        </h2>
        <ol className='grid gap-4 sm:gap-5 md:grid-cols-3'>
          {steps.map(({ icon: StepIcon, title, text }, i) => (
            <li
              key={title}
              className='flex flex-col gap-3 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6 funny:border-2 mono:border-text/15'
            >
              <div className='flex items-center gap-3'>
                <span className='flex size-11 shrink-0 items-center justify-center rounded-control bg-surface-2 text-accent'>
                  <StepIcon className='size-6' aria-hidden='true' />
                </span>
                <span className='text-sm font-semibold text-muted'>
                  Step
                  {' '}
                  {i + 1}
                </span>
              </div>
              <h3 className='font-body text-lg font-semibold text-text burgundy:font-elegant burgundy:text-2xl burgundy:italic'>{title}</h3>
              <p className='text-[15px] text-muted'>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Final call to action */}
      <section className='flex flex-col items-center gap-4 rounded-card border border-border bg-surface-2 px-5 py-10 text-center shadow-card sm:py-12 funny:border-2'>
        <h2 className='text-2xl sm:text-3xl mono:font-normal sky:font-bold cat:font-bold strict:font-semibold neon:font-bold neon:uppercase funny:font-bold forest:font-normal forest:uppercase forest:tracking-[0.16em] forest:text-xl burgundy:font-normal burgundy:text-4xl'>
          Ready to make your list?
        </h2>
        <p className='max-w-md text-muted'>It takes less than a minute. Your empty wishlist is waiting for you.</p>
        <ButtonLink to='/register'>Get started</ButtonLink>
      </section>
    </div>
  )
}
