import { describe, it, expect } from 'vitest'
import {
  CHART_OTHER_KEY,
  assignChartColors,
  donutKeyOf,
  toDonutSlices,
} from '../../packages/core/src/features/statistics/lib/chartColors'
import type { CategorySlice } from '../../packages/core/src/features/statistics/lib/summarizeStatistics'

const slices = (n: number): CategorySlice[] =>
  Array.from({ length: n }, (_, i) => ({
    name: `c${i}`,
    amount: (n - i) * 100,
    share: 1 / n,
    count: 1,
  }))

describe('통계 차트 색 매핑', () => {
  it('상위 5개는 1~5, 나머지는 모두 6', () => {
    const colored = assignChartColors(slices(8))
    expect(colored.map((s) => s.colorIndex)).toEqual([1, 2, 3, 4, 5, 6, 6, 6])
  })

  it('금액이 같아도 순위 순서대로 서로 다른 색(1~5)을 받는다', () => {
    const colored = assignChartColors(slices(5))
    expect(new Set(colored.map((s) => s.colorIndex)).size).toBe(5)
  })

  it('7개 이상이면 도넛은 상위 5개 + 기타(chart-6) 6조각, 금액은 보존된다', () => {
    const colored = assignChartColors(slices(8))
    const donut = toDonutSlices(colored)
    expect(donut).toHaveLength(6)
    expect(donut[5]).toMatchObject({ key: CHART_OTHER_KEY, name: '기타 3개', colorIndex: 6 })
    expect(donut.reduce((s, d) => s + d.amount, 0)).toBe(colored.reduce((s, c) => s + c.amount, 0))
    expect(donutKeyOf(colored, 'c0')).toBe('c0')
    expect(donutKeyOf(colored, 'c7')).toBe(CHART_OTHER_KEY)
  })

  it('6개 이하면 묶지 않고 6번째는 자기 이름으로 chart-6', () => {
    const colored = assignChartColors(slices(6))
    expect(toDonutSlices(colored).map((d) => d.name)).toEqual(colored.map((c) => c.name))
    expect(colored[5].colorIndex).toBe(6)
    expect(donutKeyOf(colored, 'c5')).toBe('c5')
  })

  it('빈 목록', () => {
    expect(assignChartColors([])).toEqual([])
    expect(toDonutSlices([])).toEqual([])
  })
})
