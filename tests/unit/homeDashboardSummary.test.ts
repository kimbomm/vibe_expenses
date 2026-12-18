import { describe, expect, it, vi } from 'vitest'

vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))

import {
  filterByMonth,
  parseMonthKey,
  recentTransactions,
  shiftMonth,
  summarizeMonth,
  summarizeNetWorth,
  toMonthKey,
  topExpenseCategories,
} from '@vibe/core/features/home-dashboard/model/dashboardSummary'
import {
  buildTransactionsRouteState,
  parseTransactionsRouteState,
} from '@vibe/core/features/home-dashboard/model/transactionsRouteState'
import type { Asset } from '@vibe/core/entities/asset/model/types'
import type { Transaction } from '@vibe/core/types'

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'id',
    ledgerId: 'l1',
    type: 'expense',
    amount: 1000,
    date: new Date(2026, 11, 10),
    category1: '식비',
    category2: '외식',
    description: '',
    createdAt: new Date(2026, 11, 10),
    createdBy: 'u1',
    ...overrides,
  }
}

function asset(overrides: Partial<Asset>): Asset {
  return {
    id: 'a',
    ledgerId: 'l1',
    name: '통장',
    category1: '현금',
    category2: '입출금',
    balance: 1000,
    currency: 'KRW',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: 'u1',
    ...overrides,
  }
}

describe('월 계산', () => {
  it('월 키를 만들고 해석한다', () => {
    expect(toMonthKey({ year: 2026, month: 3 })).toBe('2026-03')
    expect(parseMonthKey('2026-12')).toEqual({ year: 2026, month: 12 })
    expect(parseMonthKey('2026-13')).toBeNull()
    expect(parseMonthKey('abc')).toBeNull()
  })

  it('해를 넘겨 이동한다', () => {
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 })
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 })
  })

  it('다른 달 거래를 걸러 낸다', () => {
    const list = [tx({ id: 'a' }), tx({ id: 'b', date: new Date(2026, 10, 30) })]
    expect(filterByMonth(list, { year: 2026, month: 12 }).map((t) => t.id)).toEqual(['a'])
  })
})

describe('summarizeMonth', () => {
  it('수입·지출·순수입과 수입 대비 비율을 계산한다', () => {
    const s = summarizeMonth([
      tx({ type: 'income', amount: 3_200_000 }),
      tx({ type: 'expense', amount: 1_280_000 }),
    ])
    expect(s).toMatchObject({
      income: 3_200_000,
      expense: 1_280_000,
      net: 1_920_000,
      incomeCount: 1,
      expenseCount: 1,
    })
    expect(s.spentPercent).toBe(40)
    expect(s.overspent).toBe(false)
  })

  it('수입이 없으면 비율은 null이고, 지출이 있으면 초과로 본다', () => {
    const s = summarizeMonth([tx({ amount: 500 })])
    expect(s.spentPercent).toBeNull()
    expect(s.overspent).toBe(true)
    expect(summarizeMonth([]).overspent).toBe(false)
  })

  it('수입을 넘게 쓰면 초과다', () => {
    const s = summarizeMonth([tx({ type: 'income', amount: 100 }), tx({ amount: 150 })])
    expect(s.overspent).toBe(true)
    expect(s.net).toBe(-50)
    expect(s.spentPercent).toBe(150)
  })
})

describe('topExpenseCategories', () => {
  it('대분류별 지출 상위 3개를 금액순으로 낸다(수입 제외)', () => {
    const list = [
      tx({ category1: '식비', amount: 400 }),
      tx({ category1: '식비', category2: '장보기', amount: 100 }),
      tx({ category1: '주거', amount: 300 }),
      tx({ category1: '교통', amount: 100 }),
      tx({ category1: '쇼핑', amount: 50 }),
      tx({ type: 'income', category1: '급여', amount: 9999 }),
    ]
    const top = topExpenseCategories(list, 3)
    expect(top.map((c) => c.category)).toEqual(['식비', '주거', '교통'])
    expect(top[0]).toEqual({ category: '식비', amount: 500, percent: 53 })
  })

  it('금액이 같으면 이름순이다', () => {
    const top = topExpenseCategories([
      tx({ category1: '나', amount: 10 }),
      tx({ category1: '가', amount: 10 }),
    ])
    expect(top.map((c) => c.category)).toEqual(['가', '나'])
  })

  it('지출이 없으면 빈 배열이다', () => {
    expect(topExpenseCategories([tx({ type: 'income' })])).toEqual([])
  })
})

describe('recentTransactions', () => {
  it('최신 날짜순으로 N건만 돌려주고 원본을 바꾸지 않는다', () => {
    const list = [
      tx({ id: '1', date: new Date(2026, 11, 1) }),
      tx({ id: '2', date: new Date(2026, 11, 20) }),
      tx({ id: '3', date: new Date(2026, 11, 10) }),
    ]
    expect(recentTransactions(list, 2).map((t) => t.id)).toEqual(['2', '3'])
    expect(list.map((t) => t.id)).toEqual(['1', '2', '3'])
  })

  it('같은 날이면 나중에 기록한 것이 위다', () => {
    const list = [
      tx({ id: 'old', createdAt: new Date(2026, 11, 10, 9) }),
      tx({ id: 'new', createdAt: new Date(2026, 11, 10, 18) }),
    ]
    expect(recentTransactions(list).map((t) => t.id)).toEqual(['new', 'old'])
  })
})

describe('summarizeNetWorth', () => {
  it('비활성 자산을 빼고 부채를 차감한다', () => {
    const result = summarizeNetWorth([
      asset({ balance: 5000 }),
      asset({ balance: 9999, isActive: false }),
      asset({ category1: '부채', balance: -2000 }),
    ])
    expect(result).toEqual({ assets: 5000, liabilities: 2000, net: 3000 })
  })
})

describe('transactionsRouteState', () => {
  it('카테고리 이름과 월 키만 담는다', () => {
    const state = buildTransactionsRouteState('식비', { year: 2026, month: 12 })
    expect(state).toEqual({ category: '식비', month: '2026-12' })
    expect(Object.keys(state).sort()).toEqual(['category', 'month'])
  })

  it('모양이 다른 state는 무시한다', () => {
    expect(parseTransactionsRouteState(null)).toBeNull()
    expect(parseTransactionsRouteState({ category: '', month: '2026-12' })).toBeNull()
    expect(parseTransactionsRouteState({ category: '식비', month: '12' })).toBeNull()
    expect(parseTransactionsRouteState({ category: '식비', month: '2026-12' })).toEqual({
      category: '식비',
      month: { year: 2026, month: 12 },
    })
  })
})
