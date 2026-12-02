import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ApiError } from '../api/client.ts'
import { useAuth } from '../auth/authContext.ts'
import { registerSchema, type RegisterValues } from '../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../forms/formHelpers.ts'
import AuthCard from '../components/ui/AuthCard.tsx'
import Button from '../components/ui/Button.tsx'
import FormAlert from '../components/ui/FormAlert.tsx'
import TextField from '../components/ui/TextField.tsx'
import TextLink from '../components/ui/TextLink.tsx'

export default function Register() {
  const { register: registerAccount } = useAuth()

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(registerSchema),
    defaultValues: { nickname: '', email: '', password: '' } satisfies RegisterValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      // Creates the account + an empty wishlist; the router then opens /wishlist
      await registerAccount(values)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // "Email is already registered"
        setError('email', { type: 'server', message: error.message })
      } else {
        applyServerError(error, setError, ['nickname', 'email', 'password'])
      }
    }
  })

  return (
    <AuthCard
      title='Create your wishlist'
      subtitle='One minute, and your list is ready to share'
      footer={(
        <>
          Already have an account?
          {' '}
          <TextLink to='/login'>Log in</TextLink>
        </>
      )}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}

        <TextField
          label='Nickname'
          autoComplete='nickname'
          placeholder='Anna Meow'
          maxLength={60}
          autoFocus
          hint='Friends will see it on your list, e.g. “Anna’s wishlist”'
          {...register('nickname')}
          errors={errorMessages(errors.nickname)}
        />

        <TextField
          label='Email'
          type='email'
          autoComplete='email'
          inputMode='email'
          placeholder='you@example.com'
          {...register('email')}
          errors={errorMessages(errors.email)}
        />

        <TextField
          label='Password'
          type='password'
          autoComplete='new-password'
          hint='At least 8 characters'
          {...register('password')}
          errors={errorMessages(errors.password)}
        />

        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>Create account</Button>
      </form>
    </AuthCard>
  )
}
