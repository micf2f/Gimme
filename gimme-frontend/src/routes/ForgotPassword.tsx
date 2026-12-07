import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { EnvelopeIcon } from '@heroicons/react/24/solid'
import { authApi } from '../api/auth.ts'
import { ApiError } from '../api/client.ts'
import { forgotPasswordSchema, type ForgotPasswordValues } from '../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../forms/formHelpers.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import TextField from '../components/ui/TextField.tsx'
import TextLink from '../components/ui/TextLink.tsx'

export default function ForgotPassword() {
  const [sentTo, setSentTo] = useState('')

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' } satisfies ForgotPasswordValues,
  })

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await authApi.forgotPassword(email)
      setSentTo(email)
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setError('root.server', { type: 'server', message: 'Too many attempts. Please wait a few minutes and try again.' })
      } else {
        applyServerError(error, setError, ['email'])
      }
    }
  })

  const footer = (
    <>
      Remembered it?
      {' '}
      <TextLink to='/login'>Back to log in</TextLink>
    </>
  )

  // The backend answers the same way whether or not the email exists, so the message stays neutral
  if (sentTo) {
    return (
      <AuthCard title='Check your inbox' icon={EnvelopeIcon} footer={footer}>
        <div className='flex flex-col items-center gap-4 text-center'>
          <p className='text-muted'>
            If an account exists for
            {' '}
            <span className='font-semibold break-all text-text'>{sentTo}</span>
            , we’ve sent a link to reset the password. It’s valid for 1 hour.
          </p>
          <p className='text-sm text-muted'>
            Don’t see it? Check your spam folder.
            <br />
            You can ask for up to 3 reset links a day (the first one + 2 resends); only the newest one works.
          </p>
          <Button variant='secondary' className='w-full' onClick={() => setSentTo('')}>
            Use a different email
          </Button>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title='Forgot your password?'
      subtitle='Enter your email and we’ll send you a link to set a new one'
      footer={footer}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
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
        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>Send reset link</Button>
      </form>
    </AuthCard>
  )
}
