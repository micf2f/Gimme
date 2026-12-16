import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { CheckIcon, ChevronDownIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../api/client.ts'
import { useAuth } from '../auth/authContext.ts'
import { registerSchema, type RegisterValues } from '../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../forms/formHelpers.ts'
import { isLanguage, languageIds } from '../i18n/languages.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import TextField from '../components/ui/TextField.tsx'
import TextLink from '../components/ui/TextLink.tsx'
import { useAppSettings } from '../theme/settingsContext.ts'
import { themes } from '../theme/themes.ts'

/** A point on the 32×32 circle's edge, clockwise from the top */
const edge = (deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180
  return `${(16 + 16 * Math.cos(rad)).toFixed(3)} ${(16 + 16 * Math.sin(rad)).toFixed(3)}`
}
const slice = (from: number, to: number) => `M16 16L${edge(from)}A16 16 0 0 1 ${edge(to)}Z`

/** Three crisp slices in SVG (a CSS conic-gradient draws jagged edges) and a light outline for white slices */
function ThemeSwatch({ swatch: [first, second, third] }: { swatch: readonly [string, string, string] }) {
  return (
    <svg viewBox='0 0 32 32' className='absolute inset-0 size-full' aria-hidden='true'>
      <circle cx='16' cy='16' r='16' fill={first} />
      <path d={slice(120, 240)} fill={second} />
      <path d={slice(240, 360)} fill={third} />
      <circle cx='16' cy='16' r='15.5' fill='none' stroke='rgb(0 0 0 / 0.1)' />
    </svg>
  )
}

/** Each circle shows the theme's three colours; a pick restyles the page at once and goes with the sign-up */
function ThemeCircles() {
  const { t } = useTranslation()
  const { theme, setTheme } = useAppSettings()
  const labelId = useId()

  return (
    <div className='flex flex-col gap-1.5'>
      <p id={labelId} className='text-sm font-medium text-text'>
        {t('register.theme')}
        <span className='font-normal text-muted'>
          {' · '}
          {t(`themes.${theme}`)}
        </span>
      </p>
      <div role='radiogroup' aria-labelledby={labelId} className='flex flex-wrap gap-2'>
        {themes.map(({ id, swatch }) => {
          const active = id === theme
          return (
            <button
              key={id}
              type='button'
              role='radio'
              aria-checked={active}
              aria-label={t(`themes.${id}`)}
              title={t(`themes.${id}`)}
              onClick={() => setTheme(id)}
              className={`relative flex size-8 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 ${
                active ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface burgundy:ring-gold' : ''
              }`}
            >
              <ThemeSwatch swatch={swatch} />
              {active && (
                <span className='relative flex size-4 items-center justify-center rounded-full bg-black/55'>
                  <CheckIcon className='size-3 text-white' aria-hidden='true' />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <p className='text-xs text-muted'>{t('register.themeHint')}</p>
    </div>
  )
}

/** Each language in its own name; switches the page at once and goes with the sign-up */
function LanguageSelect() {
  const { t } = useTranslation()
  const { language, setLanguage } = useAppSettings()
  const id = useId()

  return (
    <div className='flex flex-col gap-1.5'>
      <label htmlFor={id} className='text-sm font-medium text-text'>{t('account.language')}</label>
      <div className='relative'>
        <select
          id={id}
          value={language}
          onChange={(event) => {
            if (isLanguage(event.target.value)) setLanguage(event.target.value)
          }}
          className='h-11 w-full cursor-pointer appearance-none rounded-control border border-border bg-surface pr-10 pl-4 text-text focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none funny:border-2'
        >
          {languageIds.map(code => <option key={code} value={code}>{t(`languages.${code}`)}</option>)}
        </select>
        <ChevronDownIcon className='pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted' aria-hidden='true' />
      </div>
      <p className='text-xs text-muted'>{t('register.languageHint')}</p>
    </div>
  )
}

export default function Register() {
  const { t } = useTranslation()
  const { register: registerAccount } = useAuth()
  const { ownTheme, ownLanguage } = useAppSettings()

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(registerSchema),
    defaultValues: { nickname: '', email: '', password: '' } satisfies RegisterValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerAccount({ ...values, theme: ownTheme, language: ownLanguage })
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: error.message })
      } else {
        applyServerError(error, setError, ['nickname', 'email', 'password'])
      }
    }
  })

  return (
    <AuthCard
      title={t('register.title')}
      subtitle={t('register.subtitle')}
      footer={(
        <>
          {t('register.haveAccount')}
          {' '}
          <TextLink to='/login'>{t('common.logIn')}</TextLink>
        </>
      )}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}

        <TextField
          label={t('common.nickname')}
          autoComplete='nickname'
          placeholder={t('register.nicknamePlaceholder')}
          maxLength={60}
          autoFocus
          hint={t('common.nicknameHint')}
          {...register('nickname')}
          errors={errorMessages(errors.nickname)}
        />

        <TextField
          label={t('common.email')}
          type='email'
          autoComplete='email'
          inputMode='email'
          placeholder={t('common.emailPlaceholder')}
          {...register('email')}
          errors={errorMessages(errors.email)}
        />

        <TextField
          label={t('common.password')}
          type='password'
          autoComplete='new-password'
          hint={t('common.atLeast8')}
          {...register('password')}
          errors={errorMessages(errors.password)}
        />

        <ThemeCircles />
        <LanguageSelect />

        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>{t('register.submit')}</Button>
      </form>
    </AuthCard>
  )
}
