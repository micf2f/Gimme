import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useSearchParams } from 'react-router'
import { authApi } from '../api/auth.ts'
import { useAuth } from '../auth/authContext.ts'
import { resetPasswordSchema, type ResetPasswordValues } from '../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../forms/formHelpers.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button, { ButtonLink } from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import TextField from '../components/ui/TextField.tsx'
import TextLink from '../components/ui/TextLink.tsx'

/** Opened from the link in the password reset email: /reset-password?token=… */
export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const navigate = useNavigate()
  const { clearSession } = useAuth()

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirm: '' } satisfies ResetPasswordValues,
  })

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      await authApi.resetPassword(token, password)
      // The backend logged this account out everywhere, so forget the session here too
      clearSession()
      navigate('/login', { replace: true, state: { passwordReset: true } })
    } catch (error) {
      // An invalid / expired link has no field, so it's shown above the form
      applyServerError(error, setError, ['password'])
    }
  })

  if (!token) {
    return (
      <AuthCard title='Link is incomplete' subtitle='Open the link from the email again, or request a new one.'>
        <ButtonLink to='/forgot' className='w-full'>Request a new link</ButtonLink>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title='Set a new password'
      subtitle='You’ll be logged out on all devices'
      footer={<TextLink to='/forgot'>Request a new link</TextLink>}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
        <TextField
          label='New password'
          type='password'
          autoComplete='new-password'
          hint='At least 8 characters'
          autoFocus
          {...register('password')}
          errors={errorMessages(errors.password)}
        />
        <TextField
          label='Repeat password'
          type='password'
          autoComplete='new-password'
          {...register('confirm')}
          errors={errorMessages(errors.confirm)}
        />
        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>Save password</Button>
      </form>
    </AuthCard>
  )
}
