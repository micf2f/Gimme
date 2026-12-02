import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
      title='Welcome back'
      subtitle='Log in to see your wishlist'
      footer={(
        <>
          New to Gimme?
          {' '}
          <TextLink to='/register'>Create an account</TextLink>
        </>
      )}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {passwordWasReset && !serverError && (
          <FormAlert tone='success'>Your password was changed. Log in with the new one.</FormAlert>
        )}
        {serverError && <FormAlert>{serverError}</FormAlert>}

        <TextField
          label='Email'
          type='email'
          autoComplete='email'
          inputMode='email'
          placeholder='you@example.com'
          autoFocus
          {...register('email')}
          errors={errorMessages(errors.email)}
        />

        <div className='flex flex-col gap-1.5'>
          <TextField
            label='Password'
            type='password'
            autoComplete='current-password'
            {...register('password')}
            errors={errorMessages(errors.password)}
          />
          <TextLink to='/forgot' className='self-end text-sm'>Forgot password?</TextLink>
        </div>

        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>Log in</Button>
      </form>
    </AuthCard>
  )
}
