import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The app calls its API at /api on its own address (like in production, where the backend serves both):
// the dev server (and `vite preview`) forward /api to the backend. API_PROXY_TARGET for a backend elsewhere.
const apiProxy = { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:3000' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
})
