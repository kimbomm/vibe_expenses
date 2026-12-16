import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'
import base from '@vibe/config/eslint'

function boundary(glob, names) {
  const packages = names.filter((n) => n.startsWith('@vibe/'))
  return {
    files: [glob],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...names.map((n) => ({
              group: [n, `${n}/*`],
              message: `${n}는 이 패키지에서 가져올 수 없다`,
            })),
            // 상대경로로 다른 패키지나 앱 폴더를 직접 가져오는 우회도 막는다
            ...packages.map((n) => ({
              regex: `(^|/)\\.\\./${n.replace('@vibe/', '')}/src/`,
              message: `${n}는 이 패키지에서 가져올 수 없다 (상대경로 우회 금지)`,
            })),
            {
              group: ['@vibe/web', '**/apps/web/**'],
              message: '패키지는 apps/web을 가져올 수 없다',
            },
          ],
        },
      ],
    },
  }
}

export default defineConfig([
  globalIgnores(['**/dist', 'scripts', '.claude/**']),
  ...base,
  // 패키지 경계 (docs/specs/monorepo-migration.md 1절): 셸끼리, 디자인 시스템끼리, 하위가 상위를 가져오지 않는다
  // apps/web은 셸을 import()로만 가져온다. 정적 import는 두 셸 청크를 합쳐 모바일이 desktop 코드를 내려받게 한다
  {
    files: ['apps/web/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@vibe/mobile', '@vibe/mobile/*', '@vibe/desktop', '@vibe/desktop/*'],
              message: '셸은 apps/web/src/shell.ts의 import()로만 가져온다 (정적 import 금지)',
            },
          ],
        },
      ],
    },
  },
  boundary('packages/core/**', [
    '@vibe/desktop',
    '@vibe/mobile',
    '@vibe/ui-desktop',
    '@vibe/ui-mobile',
  ]),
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
