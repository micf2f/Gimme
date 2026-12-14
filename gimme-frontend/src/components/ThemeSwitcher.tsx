import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/authContext.ts'
import { useAppSettings } from '../theme/settingsContext.ts'
import { themes } from '../theme/themes.ts'
import Dropdown, { headerButtonClass, MenuOption } from './ui/Dropdown.tsx'

export default function ThemeSwitcher() {
  const { t } = useTranslation()
  const { theme, setTheme, themeDef } = useAppSettings()
  const { status, savePreferences } = useAuth()
  const ThemeIcon = themeDef.icons.theme

  return (
    <Dropdown
      buttonClass={headerButtonClass}
      label={t('header.changeTheme')}
      title={t('header.changeTheme')}
      menuClass='w-56'
      button={() => (
        <>
          <ThemeIcon className='size-5 text-accent' aria-hidden='true' />
          <span className='hidden text-sm font-medium md:inline'>{t(`themes.${themeDef.id}`)}</span>
        </>
      )}
    >
      {close => themes.map(option => (
        <MenuOption
          key={option.id}
          active={option.id === theme}
          icon={option.icons.theme}
          onSelect={() => {
            setTheme(option.id)
            // Logged in: it's the wishlist's theme, guests see it too
            if (status === 'authenticated') savePreferences({ theme: option.id })
            close()
          }}
        >
          <span className='flex-1'>{t(`themes.${option.id}`)}</span>
          <span className='flex -space-x-1'>
            {option.swatch.map(color => (
              <span key={color} className='size-3.5 rounded-full border border-black/15' style={{ backgroundColor: color }} />
            ))}
          </span>
        </MenuOption>
      ))}
    </Dropdown>
  )
}
