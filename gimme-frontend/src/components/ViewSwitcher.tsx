import { useTranslation } from 'react-i18next'
import { useAppSettings } from '../theme/settingsContext.ts'
import { viewIcons, viewIds } from '../theme/themes.ts'
import Dropdown, { MenuOption } from './ui/Dropdown.tsx'

/** Phones: one button with the current view's icon and a menu. Tablet / desktop: all three side by side. */
export default function ViewSwitcher() {
  const { t } = useTranslation()
  const { view, setView } = useAppSettings()
  const CurrentIcon = viewIcons[view]

  return (
    <>
      <Dropdown
        className='sm:hidden'
        buttonClass='inline-flex size-11 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-accent transition-colors hover:bg-surface-2 funny:border-2 funny:shadow-card burgundy:text-gold'
        label={t('views.current', { view: t(`views.${view}`) })}
        title={t('views.change')}
        menuLabel={t('views.choose')}
        menuClass='w-52'
        button={() => <CurrentIcon className='size-5' aria-hidden='true' />}
      >
        {close => viewIds.map(id => (
          <MenuOption
            key={id}
            active={id === view}
            icon={viewIcons[id]}
            checkClass='burgundy:text-gold'
            onSelect={() => {
              setView(id)
              close()
            }}
          >
            <span className='flex-1'>{t(`views.${id}`)}</span>
          </MenuOption>
        ))}
      </Dropdown>

      <div role='group' aria-label={t('views.choose')} className='hidden items-center gap-1 rounded-control border border-border bg-surface p-1 sm:flex funny:border-2'>
        {viewIds.map((id) => {
          const Icon = viewIcons[id]
          const active = id === view
          return (
            <button
              key={id}
              type='button'
              title={t(`views.${id}`)}
              aria-label={t(`views.${id}`)}
              aria-pressed={active}
              onClick={() => setView(id)}
              className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-control transition-colors ${
                active
                  ? 'bg-accent text-accent-contrast neon:shadow-[0_0_12px_rgb(34_211_238/0.6)] burgundy:bg-gold'
                  : 'text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <Icon className='size-5' aria-hidden='true' />
            </button>
          )
        })}
      </div>
    </>
  )
}
