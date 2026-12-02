import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAuth } from '../../auth/authContext.ts'
import { editNicknameSchema, type EditNicknameValues } from '../../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../../forms/formHelpers.ts'
import Button from '../ui/Button.tsx'
import FormAlert from '../ui/FormAlert.tsx'
import Modal from '../ui/Modal.tsx'
import TextField from '../ui/TextField.tsx'

export default function EditNicknameDialog({ onClose }: { onClose: () => void }) {
  const { user, updateNickname } = useAuth()

  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    ...formOptions,
    resolver: zodResolver(editNicknameSchema),
    defaultValues: { nickname: user?.nickname ?? '' } satisfies EditNicknameValues,
  })

  const onSubmit = handleSubmit(async ({ nickname }) => {
    try {
      await updateNickname(nickname)
      onClose()
    } catch (error) {
      applyServerError(error, setError, ['nickname'])
    }
  })

  return (
    <Modal title='Edit nickname' description='Friends see it on your list, e.g. “Anna’s wishlist”.' onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
        <TextField
          label='Nickname'
          autoComplete='nickname'
          maxLength={60}
          autoFocus
          {...register('nickname')}
          errors={errorMessages(errors.nickname)}
        />
        <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
          <Button type='button' variant='secondary' onClick={onClose}>Cancel</Button>
          <Button type='submit' loading={isSubmitting}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}
