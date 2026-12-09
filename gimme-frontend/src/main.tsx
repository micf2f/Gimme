import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n/index.ts'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider.tsx'
import AppSettingsProvider from './theme/AppSettingsProvider.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppSettingsProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AppSettingsProvider>
  </StrictMode>,
)
