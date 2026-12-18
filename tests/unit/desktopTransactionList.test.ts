import { describe, it, expect } from 'vitest'
import {
  EMPTY_FILTER,
  compactWon,
  countActiveFilters,
  filterTransactions,
  inMonth,
  summarizeTransactions,
  totalsByDate,
} from '../../packages/desktop/src/features/transaction-list/lib/transactionFilters'
import {
  MAX_CUSTOM_MONTHS,
  buildRecentMonthKeys,
  periodCacheKey,
  resolveSearchPeriod,
} from '../../packages/desktop/src/features/transaction-search/lib/searchPeriod'
import type { Transaction } from '@vibe/core/types'

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: '2026-12_a',
    ledgerId: 'l1',
    type: 'expense',
    amount: 10000,
    date: new Date(2026, 11, 15, 12),
    category1: '식비',
    category2: '외식',
    paymentMethod1: '신한카드',
    description: '점심',
    createdAt: new Date(2026, 11, 15),
    createdBy: 'u1',
    ...overrides,
  }
}

describe('PC 내역 필터', () => {
  const list = [
    tx({ id: 'a' }),
    tx({
      id: 'b',
      type: 'income',
      category1: '급여',
      category2: '월급',
      description: '',
      amount: 3000000,
    }),
    tx({
      id: 'c',
      createdBy: 'u2',
      category1: '교통',
      category2: '버스',
      description: '출근',
      paymentMethod1: '현금',
    }),
  ]

  it('종류·카테고리·결제수단·작성자 조건이 모두 맞는 거래만 남긴다', () => {
    expect(filterTransactions(list, { ...EMPTY_FILTER, type: 'income' }).map((t) => t.id)).toEqual([
      'b',
    ])
    expect(
      filterTransactions(list, { ...EMPTY_FILTER, category1: '교통' }).map((t) => t.id)
    ).toEqual(['c'])
    expect(
      filterTransactions(list, { ...EMPTY_FILTER, payment1: '현금' }).map((t) => t.id)
    ).toEqual(['c'])
    expect(filterTransactions(list, { ...EMPTY_FILTER, authorId: 'u2' }).map((t) => t.id)).toEqual([
      'c',
    ])
  })

  it('검색어는 내역·메모·카테고리·결제수단에서 찾고 내역이 빈 거래는 소분류명으로도 찾는다', () => {
    expect(filterTransactions(list, { ...EMPTY_FILTER, query: ' 점심 ' }).map((t) => t.id)).toEqual(
      ['a']
    )
    expect(filterTransactions(list, { ...EMPTY_FILTER, query: '월급' }).map((t) => t.id)).toEqual([
      'b',
    ])
    expect(filterTransactions(list, { ...EMPTY_FILTER, query: '신한' }).map((t) => t.id)).toEqual([
      'a',
      'b',
    ])
    expect(filterTransactions(list, { ...EMPTY_FILTER, query: '없는말' })).toEqual([])
  })

  it('필터 개수는 작성자·검색어를 세지 않는다', () => {
    expect(countActiveFilters({ ...EMPTY_FILTER, authorId: 'u1', query: 'x' })).toBe(0)
    expect(countActiveFilters({ ...EMPTY_FILTER, type: 'expense', category1: '식비' })).toBe(2)
  })

  it('합계와 날짜별 합계, 달 구분', () => {
    expect(summarizeTransactions(list)).toEqual({ income: 3000000, expense: 20000, count: 3 })
    const byDate = totalsByDate(list)
    expect(byDate.get('2026-12-15')?.count).toBe(3)
    expect(inMonth(list, 2026, 11)).toHaveLength(3)
    expect(inMonth(list, 2026, 10)).toHaveLength(0)
  })

  it('달력 칸 금액은 짧게 줄인다', () => {
    expect(compactWon(800)).toBe('800')
    expect(compactWon(8500)).toBe('8.5천')
    expect(compactWon(12000)).toBe('1.2만')
    expect(compactWon(38000)).toBe('3.8만')
    expect(compactWon(320000)).toBe('32만')
    expect(compactWon(3200000)).toBe('320만')
    expect(compactWon(150000000)).toBe('1.5억')
  })
})

describe('PC 검색 기간', () => {
  const now = new Date(2026, 11, 18)

  it('기본 최근 3개월은 이번 달을 포함한 월 3개만 읽는다', () => {
    expect(buildRecentMonthKeys(3, now)).toEqual(['2026-10', '2026-11', '2026-12'])
    const r = resolveSearchPeriod({ kind: 'recent', months: 3 }, now)
    expect(r.ok && r.monthKeys.length).toBe(3)
  })

  it('최근 12개월은 해를 넘겨도 월 12개', () => {
    const keys = buildRecentMonthKeys(12, new Date(2026, 1, 3))
    expect(keys).toHaveLength(12)
    expect(keys[0]).toBe('2025-03')
    expect(keys[11]).toBe('2026-02')
  })

  it('직접 선택은 순서·범위를 검증한다', () => {
    expect(resolveSearchPeriod({ kind: 'custom', start: '2026-05', end: '2026-03' }, now)).toEqual({
      ok: false,
      error: '시작월이 끝월보다 늦어요',
    })
    expect(resolveSearchPeriod({ kind: 'custom', start: '', end: '2026-03' }, now).ok).toBe(false)
    const tooLong = resolveSearchPeriod({ kind: 'custom', start: '2020-01', end: '2026-12' }, now)
    expect(tooLong.ok).toBe(false)
    const ok = resolveSearchPeriod({ kind: 'custom', start: '2026-01', end: '2026-03' }, now)
    expect(ok.ok && ok.monthKeys).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(MAX_CUSTOM_MONTHS).toBe(36)
  })

  it('캐시 키는 가계부와 기간 양끝으로 정한다', () => {
    expect(periodCacheKey('l1', ['2026-10', '2026-11', '2026-12'])).toBe('l1|2026-10~2026-12')
  })
})
