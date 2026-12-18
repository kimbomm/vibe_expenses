import { describe, expect, it } from 'vitest'
import { summarizeMonth } from '../../packages/core/src/features/home-summary/lib/summarizeMonth'
import {
  monthKeyToDate,
  parseTransactionsRouteState,
} from '../../packages/core/src/config/transactionsRouteState'
import type { Transaction } from '../../packages/core/src/entities/transaction/model/types'

function tx(partial: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'date'>) {
  return {
    id: Math.random().toString(36),
    ledgerId: 'l1',
    category1: '식비',
    category2: '외식',
    description: '',
    createdAt: new Date(2026, 11, 1),
    createdBy: 'u1',
    ...partial,
  } as Transaction
}

describe('summarizeMonth', () => {
  const data = [
    tx({ type: 'income', amount: 3000000, date: new Date(2026, 11, 10, 12), category1: '급여' }),
    tx({ type: 'expense', amount: 38000, date: new Date(2026, 11, 18, 12) }),
    tx({ type: 'expense', amount: 55000, date: new Date(2026, 11, 17, 12), category1: '교통' }),
    tx({ type: 'expense', amount: 12000, date: new Date(2026, 11, 16, 12) }),
    tx({ type: 'expense', amount: 999, date: new Date(2026, 10, 30, 12) }),
  ]

  it('선택한 달만 집계한다', () => {
    const s = summarizeMonth(data, 2026, 12)
    expect(s.income).toBe(3000000)
    expect(s.expense).toBe(105000)
    expect(s.net).toBe(2895000)
    expect(s.count).toBe(4)
    expect(s.incomeCount).toBe(1)
    expect(s.expenseCount).toBe(3)
    expect(s.spentRatio).toBeCloseTo(0.035)
  })

  it('최근 거래 3건은 날짜 내림차순이다', () => {
    const s = summarizeMonth(data, 2026, 12)
    expect(s.recent.map((t) => t.amount)).toEqual([38000, 55000, 12000])
  })

  it('많이 쓴 곳은 대분류별 지출 합 내림차순이다', () => {
    const s = summarizeMonth(data, 2026, 12)
    expect(s.topCategories.map((c) => [c.category, c.amount])).toEqual([
      ['교통', 55000],
      ['식비', 50000],
    ])
    expect(s.topCategories[0].share).toBeCloseTo(55000 / 105000)
  })

  it('많이 쓴 곳 비율은 그 달 전체 지출 대비이고 지출이 없으면 항목이 없다', () => {
    const s = summarizeMonth(data, 2026, 12)
    expect(s.topCategories.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1)
    expect(summarizeMonth([data[0]], 2026, 12).topCategories).toEqual([])
  })

  it('수입이 없으면 지출 비율은 null, 거래가 없으면 0', () => {
    expect(summarizeMonth([data[1]], 2026, 12).spentRatio).toBeNull()
    const empty = summarizeMonth([], 2026, 12)
    expect(empty).toMatchObject({ income: 0, expense: 0, net: 0, count: 0 })
    expect(empty.topCategories).toEqual([])
  })
})

describe('parseTransactionsRouteState', () => {
  it('월과 카테고리 이름만 받는다', () => {
    expect(parseTransactionsRouteState({ month: '2026-12', category: '식비', amount: 1 })).toEqual({
      month: '2026-12',
      category: '식비',
    })
  })

  it('틀린 값은 버린다', () => {
    expect(parseTransactionsRouteState(null)).toEqual({})
    expect(parseTransactionsRouteState('x')).toEqual({})
    expect(parseTransactionsRouteState({ month: '2026-13', category: ' ' })).toEqual({})
  })

  it('monthKeyToDate', () => {
    expect(monthKeyToDate('2026-12')).toEqual(new Date(2026, 11, 1))
    expect(monthKeyToDate('bad')).toBeNull()
  })
})
