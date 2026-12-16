import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'
import base from '@vibe/config/eslint'

function boundary(glob, names) {
  return {
    files: [glob],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: names.map((n) => ({ group: [n, `${n}/*`], message: `${n}는 이 패키지에서 가져올 수 없다` })) },
      ],
    },
  }
}

export default defineConfig([
  globalIgnores(['**/dist', 'scripts', '.claude/**']),
  ...base,
  // 패키지 경계 (docs/specs/monorepo-migration.md 1절): 셸끼리, 디자인 시스템끼리, 하위가 상위를 가져오지 않는다
  boundary('packages/core/**', ['@vibe/desktop', '@vibe/mobile', '@vibe/ui-desktop', '@vibe/ui-mobile']),
  boundary('packages/desktop/**', ['@vibe/mobile', '@vibe/ui-mobile']),
  boundary('packages/mobile/**', ['@vibe/desktop']),
  // ui-mobile이 ui-desktop의 Button을 임시로 쓴다(3단계에서 분리). 그 외 ui-desktop은 모바일 쪽을 못 가져온다
  boundary('packages/ui-desktop/**', ['@vibe/mobile', '@vibe/desktop', '@vibe/ui-mobile']),
  boundary('packages/ui-mobile/**', ['@vibe/mobile', '@vibe/desktop']),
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
