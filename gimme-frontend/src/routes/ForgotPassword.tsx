import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Trans, useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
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
        setError('root.server', { type: 'server', message: t('forgot.tooMany') })
      } else {
        applyServerError(error, setError, ['email'])
      }
    }
  })

  const footer = (
    <>
      {t('forgot.remembered')}
      {' '}
      <TextLink to='/login'>{t('forgot.backToLogin')}</TextLink>
    </>
  )

  // The backend answers the same way whether or not the email exists, so the message stays neutral
  if (sentTo) {
    return (
      <AuthCard title={t('forgot.sentTitle')} icon={EnvelopeIcon} footer={footer}>
        <div className='flex flex-col items-center gap-4 text-center'>
          <p className='text-muted'>
            <Trans
              i18nKey='forgot.sentText'
              values={{ email: sentTo }}
              components={{ email: <span className='font-semibold break-all text-text' /> }}
            />
          </p>
          <p className='text-sm text-muted'>
            {t('forgot.spam')}
            <br />
            {t('forgot.limit')}
          </p>
          <Button variant='secondary' className='w-full' onClick={() => setSentTo('')}>
            {t('forgot.differentEmail')}
          </Button>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title={t('forgot.title')}
      subtitle={t('forgot.subtitle')}
      footer={footer}
    >
      <form onSubmit={onSubmit} noValidate className='flex flex-col gap-4'>
        {errors.root?.server && <FormAlert>{errors.root.server.message}</FormAlert>}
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
        <Button type='submit' loading={isSubmitting} className='mt-1 w-full'>{t('forgot.submit')}</Button>
      </form>
    </AuthCard>
  )
}
