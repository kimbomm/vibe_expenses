import { describe, expect, it } from 'vitest'
import {
  compare,
  describeBreakdown,
  describeExpenseComparison,
  describeTrend,
  roundPercents,
  elapsedDays,
  shiftMonthKey,
  summarizeCategories,
  summarizeStatistics,
  summarizeTop,
  summarizeWeekdays,
  trendMonthKeys,
} from '../../packages/core/src/features/statistics/lib/summarizeStatistics'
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

describe('월 키', () => {
  it('연도를 넘어 이동한다', () => {
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12')
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01')
  })

  it('추세 달은 오래된 순서로 6개, 마지막이 선택한 달이다', () => {
    expect(trendMonthKeys('2026-02')).toEqual([
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ])
  })
})

describe('summarizeStatistics', () => {
  const data = [
    tx({ type: 'income', amount: 3000000, date: new Date(2026, 11, 10, 12), category1: '급여' }),
    tx({ type: 'expense', amount: 38000, date: new Date(2026, 11, 18, 12), description: '점심' }),
    tx({
      type: 'expense',
      amount: 55000,
      date: new Date(2026, 11, 17, 12),
      category1: '교통',
      category2: '지하철',
      paymentMethod1: '신한카드',
    }),
    tx({ type: 'expense', amount: 12000, date: new Date(2026, 11, 16, 12) }),
    tx({ type: 'expense', amount: 100000, date: new Date(2026, 10, 3, 12) }),
    tx({ type: 'income', amount: 500000, date: new Date(2026, 9, 3, 12), category1: '급여' }),
    tx({ type: 'expense', amount: 7, date: new Date(2025, 11, 3, 12) }),
  ]

  it('선택한 달 합계와 6개월 추세를 만든다', () => {
    const s = summarizeStatistics(data, '2026-12', { today: new Date(2026, 11, 20) })
    expect(s.totals).toMatchObject({ income: 3000000, expense: 105000, net: 2895000, count: 4 })
    expect(s.trend.map((p) => p.label)).toEqual(['7월', '8월', '9월', '10월', '11월', '12월'])
    expect(s.trend.map((p) => p.expense)).toEqual([0, 0, 0, 0, 100000, 105000])
    expect(s.trend[3].income).toBe(500000)
    expect(s.trend[5].selected).toBe(true)
    // 6개월 밖의 달은 들어가지 않는다
    expect(s.trend.reduce((sum, p) => sum + p.expense, 0)).toBe(205000)
  })

  it('전월 비교는 전월이 준비됐을 때만 만든다', () => {
    const ready = summarizeStatistics(data, '2026-12')
    expect(ready.expenseComparison).toMatchObject({ percent: 5, direction: 'up' })
    expect(describeExpenseComparison(ready.expenseComparison)).toBe('전월보다 5% 많아요')
    const notReady = summarizeStatistics(data, '2026-12', { previousMonthReady: false })
    expect(notReady.previousTotals).toBeNull()
    expect(notReady.expenseComparison).toBeNull()
  })

  it('대분류 비중은 금액 큰 순서이고 합이 1이다', () => {
    const s = summarizeStatistics(data, '2026-12')
    expect(s.expenseCategories.slices.map((c) => [c.name, c.amount])).toEqual([
      ['교통', 55000],
      ['식비', 50000],
    ])
    expect(s.expenseCategories.slices.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1)
    expect(s.incomeCategories.slices.map((c) => c.name)).toEqual(['급여'])
  })

  it('결제수단이 비면 미지정으로 묶는다', () => {
    const s = summarizeStatistics(data, '2026-12')
    expect(s.paymentMethods.slices.map((c) => c.name)).toEqual(['신한카드', '미지정'])
  })

  it('Top 거래의 제목은 내역, 비면 소분류 이름이다', () => {
    const top = summarizeTop(data.slice(0, 4), 'expense')
    expect(top.map((t) => [t.title, t.amount])).toEqual([
      ['지하철', 55000],
      ['점심', 38000],
      ['외식', 12000],
    ])
  })

  it('요일은 월~일 7칸이다', () => {
    const w = summarizeWeekdays(data.slice(0, 4))
    expect(w.map((d) => d.label)).toEqual(['월', '화', '수', '목', '금', '토', '일'])
    // 2026-12-16 수, 17 목, 18 금
    expect(w.find((d) => d.label === '수')?.total).toBe(12000)
    expect(w.find((d) => d.label === '월')?.total).toBe(0)
  })

  it('지표: 건당·하루 평균, 저축률, 가장 큰 거래', () => {
    const s = summarizeStatistics(data, '2026-12', { today: new Date(2026, 11, 21) })
    expect(s.metrics.avgExpensePerTransaction).toBe(35000)
    expect(s.metrics.avgExpensePerDay).toBe(5000)
    expect(s.metrics.savingsRate).toBeCloseTo(0.965)
    expect(s.metrics.topExpense?.amount).toBe(55000)
    expect(s.metrics.topIncome?.amount).toBe(3000000)
  })

  it('평균은 원 단위로 반올림한다', () => {
    const odd = [
      tx({ type: 'expense', amount: 100, date: new Date(2026, 11, 3, 12) }),
      tx({ type: 'expense', amount: 100, date: new Date(2026, 11, 4, 12) }),
      tx({ type: 'expense', amount: 101, date: new Date(2026, 11, 5, 12) }),
    ]
    const s = summarizeStatistics(odd, '2026-12', { today: new Date(2026, 11, 7) })
    expect(s.metrics.avgExpensePerTransaction).toBe(100)
    expect(Number.isInteger(s.metrics.avgExpensePerDay)).toBe(true)
  })

  it('지난 달 하루 평균은 그 달의 일수로 나눈다', () => {
    expect(elapsedDays('2026-11', new Date(2026, 11, 20))).toBe(30)
    expect(elapsedDays('2026-12', new Date(2026, 11, 20))).toBe(20)
  })
})

describe('읽을 수 없는 금액', () => {
  const data = [
    tx({ type: 'expense', amount: 1000, date: new Date(2026, 11, 3, 12) }),
    tx({ type: 'expense', amount: NaN, date: new Date(2026, 11, 4, 12), category1: '교통' }),
    tx({ type: 'income', amount: NaN, date: new Date(2026, 11, 5, 12) }),
    tx({ type: 'expense', amount: NaN, date: new Date(2026, 10, 5, 12) }),
  ]

  it('합계·순위·평균에서 빼고 건수를 알린다. NaN이 어디에도 없다', () => {
    const s = summarizeStatistics(data, '2026-12', { today: new Date(2026, 11, 10) })
    expect(s.totals).toMatchObject({ income: 0, expense: 1000, net: -1000, count: 3 })
    expect(s.unreadableNotice).toBe('금액을 읽을 수 없는 항목 2건은 합계에서 빠졌어요')
    expect(s.trendUnreadableNotice).toBe('금액을 읽을 수 없는 항목 1건은 합계에서 빠졌어요')
    expect(s.expenseCategories.slices.map((c) => c.name)).toEqual(['식비'])
    expect(s.topExpenses).toHaveLength(1)
    expect(s.metrics.avgExpensePerTransaction).toBe(1000)
    const numbers: number[] = []
    const walk = (v: unknown) => {
      if (typeof v === 'number') numbers.push(v)
      else if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object' && !(v instanceof Date)) Object.values(v).forEach(walk)
    }
    walk(s)
    expect(numbers.every(Number.isFinite)).toBe(true)
  })

  it('빠진 것이 없으면 안내가 없다', () => {
    expect(summarizeStatistics([], '2026-12').unreadableNotice).toBeNull()
  })

  it('수입이 읽을 수 없으면 저축률을 만들지 않는다', () => {
    expect(summarizeStatistics(data, '2026-12').metrics.savingsRate).toBeNull()
  })
})

describe('비교·텍스트 대체', () => {
  it('비교 대상이 0이면 null', () => {
    expect(compare(100, 0)).toBeNull()
    expect(compare(100, null)).toBeNull()
    expect(compare(100, NaN)).toBeNull()
    expect(compare(88, 100)).toMatchObject({ percent: 12, direction: 'down' })
    expect(describeExpenseComparison(compare(88, 100))).toBe('전월보다 12% 적어요')
    expect(describeExpenseComparison(compare(100, 100))).toBe('전월과 비슷해요')
  })

  it('추세·비중 문구에 달·이름·금액이 들어 있다', () => {
    const s = summarizeStatistics(
      [
        tx({ type: 'expense', amount: 3000, date: new Date(2026, 11, 3, 12) }),
        tx({ type: 'income', amount: 9000, date: new Date(2026, 11, 3, 12), category1: '급여' }),
      ],
      '2026-12'
    )
    expect(describeTrend(s.trend)).toContain('12월 수입 9,000원, 지출 3,000원')
    expect(s.trendDescription).toBe(describeTrend(s.trend))
    expect(describeBreakdown('지출', summarizeCategories([], 'expense'))).toBe('지출 기록이 없어요')
    expect(s.expenseCategoryDescription).toContain('식비 100%(3,000원)')
  })
})

describe('전월 비교 불완전 표식과 퍼센트 보정', () => {
  it('전월에 읽을 수 없는 항목이 있으면 문구 뒤에 일부 금액 제외를 붙인다', () => {
    const data = [
      tx({ type: 'expense', amount: 1000, date: new Date(2026, 11, 3, 12) }),
      tx({ type: 'expense', amount: 800, date: new Date(2026, 10, 3, 12) }),
      tx({ type: 'expense', amount: NaN, date: new Date(2026, 10, 4, 12) }),
    ]
    const s = summarizeStatistics(data, '2026-12')
    expect(s.expenseComparison?.incomplete).toBe(true)
    expect(describeExpenseComparison(s.expenseComparison)).toBe(
      '전월보다 25% 많아요 · 일부 금액 제외'
    )
    expect(describeExpenseComparison(compare(88, 100))).toBe('전월보다 12% 적어요')
  })

  it('카테고리 퍼센트 합은 항상 100이다', () => {
    const data = [1, 1, 1].map((n, i) =>
      tx({ type: 'expense', amount: n, date: new Date(2026, 11, 3, 12), category1: `c${i}` })
    )
    const { slices } = summarizeCategories(data, 'expense')
    expect(slices.map((c) => c.percent).sort()).toEqual([33, 33, 34])
    expect(roundPercents([0.505, 0.495])).toEqual([51, 49])
    expect(roundPercents([0, 0])).toEqual([0, 0])
    const many = [3, 3, 3, 3, 3, 3, 1].map((v) => v / 19)
    expect(roundPercents(many).reduce((a, b) => a + b, 0)).toBe(100)
  })
})
