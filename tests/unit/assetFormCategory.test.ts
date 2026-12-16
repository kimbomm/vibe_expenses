import { describe, expect, it, vi } from 'vitest'

vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))

import { shouldResetCategory2 } from '@vibe/core/features/asset-create/model/useAssetForm'

describe('shouldResetCategory2', () => {
  it('수정 모드 초기값으로 대분류가 채워질 때는 소분류를 유지한다', () => {
    // 초기 동기화 값(ref)과 현재 대분류가 같으면 초기화하지 않는다
    expect(shouldResetCategory2('현금', '현금')).toBe(false)
  })

  it('사용자가 대분류를 바꾸면 소분류를 초기화한다', () => {
    expect(shouldResetCategory2('현금', '예금')).toBe(true)
    expect(shouldResetCategory2('', '예금')).toBe(true)
  })
})
