import { describe, expect, it } from 'vitest'
import { compactWon } from '@vibe/core/lib/utils/compactWon'

// docs/design/reviews/2026-12-22-pre-deploy-review.md 3절 예시 표
const CASES: Array<[number, string]> = [
  [500, '500'],
  [8_500, '8,500'],
  [9_999, '9,999'],
  [10_000, '1만'],
  [12_000, '1.2만'],
  [18_000, '1.8만'],
  [54_000, '5.4만'],
  [60_000, '6만'],
  [99_950, '10만'],
  [320_000, '32만'],
  [999_500, '100만'],
  [1_234_567, '123만'],
  [3_200_000, '320만'],
  [12_345_678, '1,235만'],
  [99_994_999, '9,999만'],
  [99_995_000, '1억'],
  [99_999_999, '1억'],
  [100_000_000, '1억'],
  [123_456_789, '1.2억'],
  [1_234_567_890, '12.3억'],
  [9_999_999_999, '100억'],
  [12_345_678_901, '123억'],
  [1_234_567_890_123, '1.2조'],
]

describe('compactWon', () => {
  it.each(CASES)('%i -> %s', (input, expected) => {
    expect(compactWon(input)).toBe(expected)
  })

  it('부호는 떼고 절댓값으로 쓴다', () => {
    expect(compactWon(-12_000)).toBe('1.2만')
  })

  it('0은 "0"', () => {
    expect(compactWon(0)).toBe('0')
  })

  it('읽을 수 없는 값은 빈 문자열', () => {
    expect(compactWon(Number.NaN)).toBe('')
  })
})
