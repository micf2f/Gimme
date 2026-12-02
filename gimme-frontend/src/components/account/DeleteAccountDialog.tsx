import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExclamationTriangleIcon, XCircleIcon } from '@heroicons/react/24/solid'
import { ApiError } from '../../api/client.ts'
import { useAuth } from '../../auth/authContext.ts'
import { deleteAccountSchema, type DeleteAccountValues } from '../../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../../forms/formHelpers.ts'
import Button from '../ui/Button.tsx'
import FormAlert from '../ui/FormAlert.tsx'
import Modal from '../ui/Modal.tsx'
import TextField from '../ui/TextField.tsx'

/** What disappears with the account: shown in step 1 so nobody deletes by accident */
const losses = [
  'Your account and login',
  'Your wishlist and every wish in it',
  'Links you shared: friends won’t be able to open your list anymore',
  'Gifts your friends reserved for you',
]

/**
 * Two-step account deletion:
 * 1. "Are you sure?" with everything that will be lost
 * 2. confirm with the password → delete
 */
export default function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const { deleteAccount } = useAuth()
  const [step, setStep] = useState<'confirm' | 'password'>('confirm')

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: '' } satisfies DeleteAccountValues,
  })

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      // On success the user becomes a guest and the router opens the preview page
      await deleteAccount(password)
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        // "Wrong password": the session is fine, show it under the field
        setError('password', { type: 'server', message: error.message })
      } else {
        applyServerError(error, setError, ['password'])
      }
    }
  })

  if (step === 'confirm') {
    return (
      <Modal title='Delete your account?' onClose={onClose}>
        <div className='flex flex-col gap-4'>
          <div className='flex gap-3 rounded-[min(var(--radius-control),0.75rem)] border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-text'>
            <ExclamationTriangleIcon className='mt-0.5 size-5 shrink-0 text-danger' aria-hidden='true' />
            <p>
              <strong className='font-semibold'>This can’t be undone.</strong>
              {' '}
              Everything is deleted permanently and can’t be restored later, not even by us.
            </p>
          </div>

          <div className='flex flex-col gap-2'>
            <p className='text-sm font-medium text-text'>You will lose:</p>
            <ul className='flex flex-col gap-1.5'>
              {losses.map(item => (
                <li key={item} className='flex items-start gap-2 text-sm text-muted'>
                  <XCircleIcon className='mt-0.5 size-4 shrink-0 text-danger' aria-hidden='true' />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
            <Button type='button' variant='secondary' onClick={onClose} autoFocus>Cancel</Button>
            <Button type='button' variant='danger' onClick={() => setStep('password')}>Yes, delete my account</Button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title='Confirm with your password' description='Last step: enter your password to delete your account for good.' onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}

        <TextField
          label='Password'
          type='password'
          autoComplete='current-password'
          autoFocus
          {...register('password')}
          errors={errorMessages(errors.password)}
        />

        <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
          <Button type='button' variant='secondary' onClick={() => setStep('confirm')} disabled={isSubmitting}>Back</Button>
          <Button type='submit' variant='danger' loading={isSubmitting}>Delete forever</Button>
        </div>
      </form>
    </Modal>
  )
}
