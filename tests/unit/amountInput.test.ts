import { describe, expect, it } from 'vitest'
import {
  MAX_TRANSACTION_AMOUNT,
  applyAmountKey,
  formatAmountDigits,
  parseAmountText,
} from '@vibe/core/lib/utils/amountInput'

describe('applyAmountKey', () => {
  it('숫자 키는 뒤에 붙는다', () => {
    expect(applyAmountKey(0, '5')).toBe(5)
    expect(applyAmountKey(12, '3')).toBe(123)
  })

  it('00 키는 두 자리를 붙이고 0에서는 값이 그대로다', () => {
    expect(applyAmountKey(12, '00')).toBe(1200)
    expect(applyAmountKey(0, '00')).toBe(0)
    expect(applyAmountKey(0, '0')).toBe(0)
  })

  it('지우기는 마지막 자리를 지운다', () => {
    expect(applyAmountKey(1234, 'backspace')).toBe(123)
    expect(applyAmountKey(5, 'backspace')).toBe(0)
    expect(applyAmountKey(0, 'backspace')).toBe(0)
  })

  it('최대 금액(9,999,999,999원)을 넘는 입력은 무시한다', () => {
    expect(MAX_TRANSACTION_AMOUNT).toBe(9_999_999_999)
    expect(applyAmountKey(999_999_999, '9')).toBe(9_999_999_999)
    expect(applyAmountKey(9_999_999_999, '1')).toBe(9_999_999_999)
    expect(applyAmountKey(9_999_999_999, '00')).toBe(9_999_999_999)
    expect(applyAmountKey(1_000_000_000, '00')).toBe(1_000_000_000)
  })

  it('잘못된 현재 값은 0으로 본다', () => {
    expect(applyAmountKey(Number.NaN, '7')).toBe(7)
    expect(applyAmountKey(-5, '7')).toBe(7)
  })
})

describe('parseAmountText', () => {
  it('콤마와 문자를 걸러 정수로 만든다', () => {
    expect(parseAmountText('1,234원')).toBe(1234)
    expect(parseAmountText('')).toBe(0)
    expect(parseAmountText('abc')).toBe(0)
  })

  it('최대 금액을 넘으면 최대 금액으로 자른다', () => {
    expect(parseAmountText('99999999999999')).toBe(MAX_TRANSACTION_AMOUNT)
  })
})

describe('formatAmountDigits', () => {
  it('3자리 콤마', () => {
    expect(formatAmountDigits(0)).toBe('0')
    expect(formatAmountDigits(1234567)).toBe('1,234,567')
    expect(formatAmountDigits(MAX_TRANSACTION_AMOUNT)).toBe('9,999,999,999')
  })
})
