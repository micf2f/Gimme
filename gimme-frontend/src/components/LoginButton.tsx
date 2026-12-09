import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

/** Header shortcut to the login page for guests (same style as the account menu button, text only) */
export default function LoginButton() {
  const { t } = useTranslation()
  return (
    <Link
      to='/login'
      className='inline-flex h-11 cursor-pointer items-center rounded-control border border-border bg-surface px-3 text-sm font-medium whitespace-nowrap text-text transition-colors hover:bg-surface-2 sm:h-10 funny:border-2 funny:shadow-card'
    >
      {t('common.logIn')}
    </Link>
  )
}
