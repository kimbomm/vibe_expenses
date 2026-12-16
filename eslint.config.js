import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'
import base from '@vibe/config/eslint'

export default defineConfig([
  globalIgnores(['**/dist', 'scripts']),
  ...base,
  {
    // 테스트·테스트 설정: Node 환경, Firestore 가짜 구현에서 any 허용
    files: ['tests/**/*.ts', 'vitest*.config.ts'],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_' }],
    },
  },
])
