import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig, globalIgnores } from 'eslint/config'

// Same rules as ../gimme-frontend/eslint.config.js, minus the React plugins
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,js}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      // Code style: single quotes, no semicolons, 2-space indent
      stylistic.configs.customize({
        indent: 2,
        quotes: 'single',
        semi: false,
        braceStyle: '1tbs',
      }),
    ],
    languageOptions: {
      globals: globals.node,
    },
  },
])
