import { describe, expect, it } from 'vitest'
import { pickCurrentLedger } from '../../packages/desktop/src/widgets/layout/model/pickCurrentLedger'

const ledgers = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('pickCurrentLedger (조회 없이 store 값만으로 계산)', () => {
  it('주소의 가계부를 가장 먼저 쓴다', () => {
    const { current, urlLedger } = pickCurrentLedger(ledgers, 'b', 'c')
    expect(current?.id).toBe('b')
    expect(urlLedger?.id).toBe('b')
  })

  it('주소의 가계부가 내 목록에 없으면 마지막 가계부', () => {
    const { current, urlLedger } = pickCurrentLedger(ledgers, 'x', 'c')
    expect(current?.id).toBe('c')
    expect(urlLedger).toBeUndefined()
  })

  it('마지막 가계부도 없으면 첫 가계부', () => {
    expect(pickCurrentLedger(ledgers, undefined, 'x').current?.id).toBe('a')
  })

  it('가계부가 없으면 null', () => {
    expect(pickCurrentLedger([], undefined, null).current).toBeNull()
  })
})
