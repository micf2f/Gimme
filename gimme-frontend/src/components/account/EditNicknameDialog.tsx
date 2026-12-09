import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/authContext.ts'
import { editNicknameSchema, type EditNicknameValues } from '../../auth/schemas.ts'
import { applyServerError, errorMessages, formOptions } from '../../forms/formHelpers.ts'
import Button from '../ui/Button.tsx'
import FormAlert from '../ui/FormAlert.tsx'
import Modal from '../ui/Modal.tsx'
import TextField from '../ui/TextField.tsx'

export default function EditNicknameDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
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
    <Modal title={t('account.editNickname')} description={t('nickname.description')} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
        <TextField
          label={t('common.nickname')}
          autoComplete='nickname'
          maxLength={60}
          autoFocus
          {...register('nickname')}
          errors={errorMessages(errors.nickname)}
        />
        <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
          <Button type='button' variant='secondary' onClick={onClose}>{t('common.cancel')}</Button>
          <Button type='submit' loading={isSubmitting}>{t('common.save')}</Button>
        </div>
      </form>
    </Modal>
  )
}
