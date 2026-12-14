import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { headerButtonClass } from './ui/Dropdown.tsx'

export default function LoginButton() {
  const { t } = useTranslation()
  return (
    <Link to='/login' className={`${headerButtonClass} text-sm font-medium whitespace-nowrap`}>
      {t('common.logIn')}
    </Link>
  )
}
