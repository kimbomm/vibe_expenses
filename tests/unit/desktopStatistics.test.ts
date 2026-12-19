import { describe, it, expect } from 'vitest'
import {
  breakdownBy,
  buildTrend,
  changeRate,
  dailyAverage,
  describeChange,
  donutSlices,
  expenseByWeekday,
  indicatorsOf,
  sliceKeyOf,
  topTransactions,
  totalsOf,
  trendMonthKeys,
  OTHER_KEY,
} from '../../packages/desktop/src/widgets/statistics/lib/statistics'
import { trendSummary } from '../../packages/desktop/src/widgets/statistics/lib/trendSummary'
import type { Transaction } from '../../packages/core/src/types'

let seq = 0
function tx(partial: Partial<Transaction>): Transaction {
  seq += 1
  return {
    id: `t${seq}`,
    ledgerId: 'l1',
    type: 'expense',
    amount: 1000,
    date: new Date(2026, 11, 10, 12),
    category1: '식비',
    category2: '외식',
    description: '',
    createdAt: new Date(2026, 11, 10),
    createdBy: 'u1',
    ...partial,
  }
}

describe('PC 통계 집계', () => {
  it('추세 달 키는 선택한 달을 마지막으로 6개를 연도 경계를 넘어 만든다', () => {
    expect(trendMonthKeys('2026-02')).toEqual([
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ])
  })

  it('읽을 수 없는 금액(NaN)은 합계에서 빼고 건수만 센다', () => {
    const totals = totalsOf([
      tx({ type: 'income', amount: 5000 }),
      tx({ amount: 1200 }),
      tx({ amount: NaN }),
    ])
    expect(totals).toMatchObject({
      income: 5000,
      expense: 1200,
      net: 3800,
      count: 3,
      unreadableCount: 1,
    })
  })

  it('추세는 달별로 합산하고 NaN이 섞여도 NaN이 나오지 않는다', () => {
    const points = buildTrend(
      [tx({ amount: 100 }), tx({ amount: NaN }), tx({ amount: 50, date: new Date(2026, 10, 3) })],
      ['2026-11', '2026-12']
    )
    expect(points.map((p) => p.expense)).toEqual([50, 100])
    expect(points.every((p) => Number.isFinite(p.expense) && Number.isFinite(p.income))).toBe(true)
    expect(points[1].label).toBe('12월')
  })

  it('증감율은 비교값이 0이면 null, 문구는 전월 기록 없음', () => {
    expect(changeRate(100, 0)).toBeNull()
    expect(changeRate(150, 100)).toBe(50)
    expect(describeChange(null)).toBe('전월 기록 없음')
    expect(describeChange(12.4)).toBe('전월 +12%')
    expect(describeChange(-12.4)).toBe('전월 −12%')
    expect(describeChange(0.2)).toBe('전월과 같아요')
  })

  it('하루 평균은 이번 달이면 오늘까지, 지난 달이면 그 달 일수로 나눈다', () => {
    const now = new Date(2026, 11, 10)
    expect(dailyAverage(1000, '2026-12', now)).toBe(100)
    expect(dailyAverage(3100, '2026-10', now)).toBe(100)
  })

  it('카테고리 합계는 금액 큰 순이고 읽을 수 없는 금액은 빠진다', () => {
    const items = breakdownBy(
      [
        tx({ category1: '식비', amount: 300 }),
        tx({ category1: '교통', amount: 700 }),
        tx({ category1: '식비', amount: 100 }),
        tx({ category1: '문화', amount: NaN }),
        tx({ type: 'income', category1: '급여', amount: 9999 }),
      ],
      'expense',
      (t) => t.category1
    )
    expect(items.map((i) => i.name)).toEqual(['교통', '식비'])
    expect(items[0]).toMatchObject({ amount: 700, colorIndex: 1 })
    expect(items[0].share + items[1].share).toBeCloseTo(1)
  })

  it('도넛은 상위 5개와 나머지를 묶은 기타(chart-6)로 6색을 넘지 않는다', () => {
    const many = breakdownBy(
      Array.from({ length: 8 }, (_, i) => tx({ category1: `c${i}`, amount: 800 - i * 100 })),
      'expense',
      (t) => t.category1
    )
    const slices = donutSlices(many)
    expect(slices).toHaveLength(6)
    expect(slices[5]).toMatchObject({ key: OTHER_KEY, colorIndex: 6 })
    expect(slices[5].amount).toBe(many.slice(5).reduce((s, i) => s + i.amount, 0))
    expect(Math.max(...many.map((i) => i.colorIndex))).toBe(6)
    expect(sliceKeyOf(many, 'c0')).toBe('c0')
    expect(sliceKeyOf(many, 'c7')).toBe(OTHER_KEY)
  })

  it('항목이 6개 이하면 묶지 않는다', () => {
    const six = breakdownBy(
      Array.from({ length: 6 }, (_, i) => tx({ category1: `c${i}`, amount: 600 - i * 100 })),
      'expense',
      (t) => t.category1
    )
    expect(donutSlices(six).map((s) => s.name)).toEqual(six.map((i) => i.name))
  })

  it('요일별 지출은 7칸이 항상 있다(일요일부터)', () => {
    const rows = expenseByWeekday([tx({ amount: 400, date: new Date(2026, 11, 13, 12) })])
    expect(rows.map((r) => r.label)).toEqual(['일', '월', '화', '수', '목', '금', '토'])
    expect(rows[0]).toMatchObject({ count: 1, total: 400 })
    expect(rows[3]).toMatchObject({ count: 0, total: 0 })
  })

  it('Top 5와 지표는 읽을 수 없는 금액을 제외한다', () => {
    const list = [
      tx({ amount: NaN }),
      tx({ amount: 300 }),
      tx({ amount: 900 }),
      tx({ amount: 100 }),
      tx({ type: 'income', amount: 5000 }),
    ]
    expect(topTransactions(list, 'expense', 2).map((t) => t.amount)).toEqual([900, 300])
    const indicators = indicatorsOf(list)
    expect(indicators.expense).toMatchObject({ max: 900, count: 3 })
    expect(indicators.expense.average).toBeCloseTo(433.33, 1)
    expect(indicators.income.max).toBe(5000)
  })

  it('거래가 없으면 지표는 0이고 날짜는 null', () => {
    expect(indicatorsOf([]).expense).toEqual({ average: 0, max: 0, maxDate: null, count: 0 })
  })

  it('추세 요약 문구는 직전 달과 비교한다', () => {
    const base = { income: 0, net: 0, count: 1, incomeCount: 0, unreadableCount: 0 }
    const points = [
      { key: '2026-11', label: '11월', expense: 1000, expenseCount: 1, ...base },
      { key: '2026-12', label: '12월', expense: 600, expenseCount: 1, ...base },
    ]
    expect(trendSummary(points)).toBe('12월 지출은 11월보다 400원 적어요')
    expect(trendSummary([{ ...points[0], expenseCount: 0 }, points[1]])).toBe(
      '12월 지출은 600원이에요'
    )
  })
})
