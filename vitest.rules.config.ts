import { defineConfig } from 'vitest/config'

// 보안 규칙 테스트: Firestore 에뮬레이터 필요 (pnpm test:rules)
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts'],
    // 에뮬레이터 데이터를 공유하므로 파일·테스트를 직렬로 실행
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 30000,
  },
})
