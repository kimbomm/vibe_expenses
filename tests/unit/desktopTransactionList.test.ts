import { describe, it, expect } from 'vitest'
import { compactWon } from '../../packages/desktop/src/shared/compactWon'

// 필터·기간·검색 규칙은 core(transactionSearch.test.ts)에서 검증한다. 여기는 PC 달력 칸 금액 표기만 본다
describe('PC 달력 칸 금액', () => {
  it('짧게 줄인다', () => {
    expect(compactWon(800)).toBe('800')
    expect(compactWon(8500)).toBe('8.5천')
    expect(compactWon(12000)).toBe('1.2만')
    expect(compactWon(38000)).toBe('3.8만')
    expect(compactWon(320000)).toBe('32만')
    expect(compactWon(3200000)).toBe('320만')
    expect(compactWon(150000000)).toBe('1.5억')
  })
})
