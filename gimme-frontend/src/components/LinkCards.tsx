import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ExclamationTriangleIcon } from '@heroicons/react/24/solid'
import type { Icon } from '../theme/themes.ts'
import AuthCard from './ui/AuthCard.tsx'
import { ButtonLink } from './ui/Button.tsx'
import FormAlert from './ui/FormAlert.tsx'
import Spinner from './ui/Spinner.tsx'

// Cards for the pages opened from email links

const HomeButton = () => {
  const { t } = useTranslation()
  return <ButtonLink to='/' variant='secondary' className='w-full'>{t('common.home')}</ButtonLink>
}

export function LinkIncomplete() {
  const { t } = useTranslation()
  return (
    <AuthCard title={t('common.linkIncomplete')} icon={ExclamationTriangleIcon} subtitle={t('common.linkIncompleteText')}>
      <HomeButton />
    </AuthCard>
  )
}

export function LinkWorking({ title, icon }: { title: string, icon: Icon }) {
  const { t } = useTranslation()
  return (
    <AuthCard title={title} icon={icon} subtitle={t('common.justAMoment')}>
      <Spinner label={title} />
    </AuthCard>
  )
}

/** The error, then `children` (default: a Home button) */
export function LinkFailed({ title, message, children = <HomeButton /> }: { title: string, message: string, children?: ReactNode }) {
  return (
    <AuthCard title={title} icon={ExclamationTriangleIcon}>
      <div className='flex flex-col gap-4'>
        <FormAlert>{message}</FormAlert>
        {children}
      </div>
    </AuthCard>
  )
}
