import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { useAuth } from '../auth/authContext.ts'
import { loginSchema, type LoginValues } from '../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../forms/formHelpers.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import TextField from '../components/ui/TextField.tsx'
import TextLink from '../components/ui/TextLink.tsx'

export default function Login() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const location = useLocation()
  const passwordWasReset = (location.state as { passwordReset?: boolean } | null)?.passwordReset

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' } satisfies LoginValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      // On success the auth state changes and the router sends the user to /wishlist
      await login(values)
    } catch (error) {
      applyServerError(error, setError, ['email', 'password'])
    }
  })

  const serverError = errors.root?.server?.message

  return (
    <AuthCard
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footer={(
        <>
          {t('login.newHere')}
          {' '}
          <TextLink to='/register'>{t('login.createAccount')}</TextLink>
        </>
      )}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {passwordWasReset && !serverError && (
          <FormAlert tone='success'>{t('login.passwordChanged')}</FormAlert>
        )}
        {serverError && <FormAlert>{serverError}</FormAlert>}

        <TextField
          label={t('common.email')}
          type='email'
          autoComplete='email'
          inputMode='email'
          placeholder={t('common.emailPlaceholder')}
          autoFocus
          {...register('email')}
          errors={errorMessages(errors.email)}
        />

        <div className='flex flex-col gap-1.5'>
          <TextField
            label={t('common.password')}
            type='password'
            autoComplete='current-password'
            {...register('password')}
            errors={errorMessages(errors.password)}
          />
          <TextLink to='/forgot' className='self-end text-sm'>{t('login.forgot')}</TextLink>
        </div>

        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>{t('common.logIn')}</Button>
      </form>
    </AuthCard>
  )
}
