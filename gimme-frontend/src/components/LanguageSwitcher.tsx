import { useTranslation } from 'react-i18next'
import { LanguageIcon } from '@heroicons/react/24/solid'
import { languageIds, shortLabels } from '../i18n/languages.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import Dropdown, { headerButtonClass, MenuOption } from './ui/Dropdown.tsx'

/** Logged-out visitors only (the account menu has it otherwise); this device only, sign-up starts with it */
export default function LanguageSwitcher() {
  const { t } = useTranslation()
  const { language, setLanguage } = useAppSettings()

  return (
    <Dropdown
      buttonClass={headerButtonClass}
      label={t('header.changeLanguage')}
      title={t('header.changeLanguage')}
      menuClass='w-44'
      button={() => (
        <>
          <LanguageIcon className='hidden size-5 text-accent sm:block' aria-hidden='true' />
          <span className='text-sm font-medium'>{shortLabels[language]}</span>
        </>
      )}
    >
      {close => languageIds.map(code => (
        <MenuOption
          key={code}
          active={code === language}
          lang={code}
          onSelect={() => {
            setLanguage(code)
            close()
          }}
        >
          <span className='flex-1'>{t(`languages.${code}`)}</span>
        </MenuOption>
      ))}
    </Dropdown>
  )
}
