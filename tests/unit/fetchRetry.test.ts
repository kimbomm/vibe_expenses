import { describe, expect, it } from 'vitest'
import { shouldRetryFetch } from '@vibe/core/lib/fetchRetry'

describe('shouldRetryFetch', () => {
  it('조회에 실패했고 조회 중이 아니면 다시 한다', () => {
    expect(shouldRetryFetch('실패', false)).toBe(true)
  })
  it('오류가 없으면 보내지 않는다(읽기 증가 방지)', () => {
    expect(shouldRetryFetch(null, false)).toBe(false)
  })
  it('이미 조회 중이면 중복해서 보내지 않는다', () => {
    expect(shouldRetryFetch('실패', true)).toBe(false)
  })
})
