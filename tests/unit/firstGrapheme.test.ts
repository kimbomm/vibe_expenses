import { describe, expect, it } from 'vitest'
import { buildRowMeta } from '../../packages/mobile/src/widgets/transaction-list/lib/rowMeta'
import type { Transaction } from '@vibe/core/types'
import { firstGrapheme, initialOf, startsWithEmoji, stripLeadingEmoji } from '@vibe/core/lib/utils/firstGrapheme'

describe('firstGrapheme', () => {
  it.each([
    ['🍚 식비', '🍚'],
    ['☕️ 카페', '☕️'],
    ['👨‍👩‍👧 가족', '👨‍👩‍👧'],
    ['식비', '식'],
    ['', ''],
    ['coffee', 'c'],
  ])('%s -> %s', (input, expected) => {
    expect(firstGrapheme(input)).toBe(expected)
  })

  it('반쪽 서로게이트가 나오지 않는다', () => {
    const first = firstGrapheme('🍚 식비')
    expect(first.length).toBe(2)
    expect(first.charCodeAt(1)).toBeGreaterThanOrEqual(0xdc00)
  })

  it('null, undefined는 빈 문자열', () => {
    expect(firstGrapheme(null)).toBe('')
    expect(firstGrapheme(undefined)).toBe('')
  })
})

describe('initialOf', () => {
  it('영문 소문자는 대문자로, 한글·이모지는 그대로', () => {
    expect(initialOf('coffee')).toBe('C')
    expect(initialOf('식비')).toBe('식')
    expect(initialOf('🍚 식비')).toBe('🍚')
    expect(initialOf('👨‍👩‍👧 가족')).toBe('👨‍👩‍👧')
  })

  it('공백은 다듬고, 비면 대체 문자', () => {
    expect(initialOf('  kim')).toBe('K')
    expect(initialOf('')).toBe('?')
    expect(initialOf('   ')).toBe('?')
    expect(initialOf(undefined, 'U')).toBe('U')
  })
})

describe('startsWithEmoji / stripLeadingEmoji', () => {
  it.each([
    ['🍚 식비', true],
    ['☕️ 카페', true],
    ['👨‍👩‍👧 가족', true],
    ['식비', false],
    ['1번 지출', false],
    ['coffee', false],
    ['', false],
  ])('%s -> %s', (input, expected) => {
    expect(startsWithEmoji(input)).toBe(expected)
  })

  it.each([
    ['🍚 식비', '식비'],
    ['☕️카페', '카페'],
    ['👨‍👩‍👧 가족', '가족'],
    ['식비', '식비'],
    ['🍚', '🍚'],
    ['🍚 ', '🍚 '],
  ])('%s 에서 이모지를 떼면 %s', (input, expected) => {
    expect(stripLeadingEmoji(input)).toBe(expected)
  })
})

describe('행 아랫줄(buildRowMeta)', () => {
  const base = {
    id: 't1',
    ledgerId: 'L1',
    type: 'expense',
    amount: 1000,
    date: new Date(2025, 2, 5, 12),
    category1: '🍚 식비',
    category2: '점심',
    paymentMethod1: '카드',
    description: '',
    createdAt: new Date(2025, 2, 5),
    createdBy: 'u1',
  } as unknown as Transaction

  it('원에 이모지가 보이면 아랫줄에서 이모지를 뗀다', () => {
    expect(buildRowMeta(base, { withSubcategory: true })).toBe('식비 · 점심 · 카드')
  })

  it('이름에 이모지가 없으면 그대로', () => {
    expect(buildRowMeta({ ...base, category1: '교통' }, {})).toBe('교통 · 카드')
  })

  it('올해가 아닌 거래만 날짜에 연도를 붙인다', () => {
    const today = new Date(2026, 11, 22)
    expect(buildRowMeta(base, { withDate: true, today })).toBe('식비 · 카드 · 2025년 3월 5일')
    const thisYear = { ...base, date: new Date(2026, 2, 5, 12) }
    expect(buildRowMeta(thisYear, { withDate: true, today })).toBe('식비 · 카드 · 3월 5일')
  })
})
