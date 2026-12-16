import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './apps/web/vite.config'

// 단위 테스트: 에뮬레이터 없이 실행 (pnpm test)
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'node',
      include: ['tests/unit/**/*.test.ts'],
      restoreMocks: true,
    },
  })
)
