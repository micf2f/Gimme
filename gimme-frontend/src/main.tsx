import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { storedLanguage, switchLanguage } from './i18n/index.ts'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider.tsx'
import AppSettingsProvider from './theme/AppSettingsProvider.tsx'
import './index.css'

// After a new deploy, a tab opened before it asks for page files that are gone: load the new version instead
window.addEventListener('vite:preloadError', () => window.location.reload())

// A Russian / Ukrainian device waits for its texts, so the first screen never flashes English
void switchLanguage(storedLanguage()).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppSettingsProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AppSettingsProvider>
    </StrictMode>,
  )
})
