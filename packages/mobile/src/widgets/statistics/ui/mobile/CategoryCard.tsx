import { lazy, Suspense, useState } from 'react'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { describeBreakdown } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import type {
  Breakdown,
  StatisticsData,
} from '@vibe/core/features/statistics/lib/summarizeStatistics'
import {
  assignChartColors,
  CHART_OTHER_KEY,
  toDonutSlices,
} from '@vibe/core/features/statistics/lib/chartColors'
import { compactWon } from '@vibe/core/lib/utils/compactWon'
import { formatWon } from '../../../../shared/formatWon'
import { DONUT_SIZE, type DonutSlice as DonutDrawSlice } from './chartTypes'

const DonutChart = lazy(() => import('./DonutChart'))

type Tab = 'expense' | 'income' | 'payment'

const TAB_OPTIONS: { value: Tab; label: string }[] = [
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
  { value: 'payment', label: '결제수단' },
]

const TAB_TITLE: Record<Tab, string> = {
  expense: '지출',
  income: '수입',
  payment: '결제수단별 지출',
}
interface Row {
  name: string
  amount: number
  /** 정수 퍼센트(목록 합이 100) */
  percent: number
  color: string
  /** 기타 묶음은 눌러도 열 수 있는 내역이 없다 */
  other?: boolean
}

/** 금액 순위 상위 5개가 chart-1~5, 나머지는 "기타 N개"(chart-6). 도넛·목록이 같은 색 번호를 쓴다 */
function toRows(breakdown: Breakdown): Row[] {
  const colored = assignChartColors(breakdown.slices)
  const percentOf = new Map(breakdown.slices.map((s) => [s.name, s.percent]))
  const donut = toDonutSlices(colored)
  const namedPercent = donut
    .filter((d) => d.key !== CHART_OTHER_KEY)
    .reduce((sum, d) => sum + (percentOf.get(d.key) ?? 0), 0)
  return donut.map((d) => ({
    name: d.name,
    amount: d.amount,
    percent: d.key === CHART_OTHER_KEY ? 100 - namedPercent : (percentOf.get(d.key) ?? 0),
    color: `var(--chart-${d.colorIndex})`,
    other: d.key === CHART_OTHER_KEY,
  }))
}

interface CategoryCardProps {
  data: StatisticsData
  /** 지출 카테고리 행을 누르면 그 달·카테고리 내역을 연다(내역 필터는 지출 대분류만 받는다) */
  onSelectExpenseCategory: (category: string) => void
}

/** 지출/수입/결제수단 탭 + 도넛 + 범례 목록. 목록 행에 이름·비율·금액이 글자로 있어 색만으로 구분하지 않는다 */
export function CategoryCard({ data, onSelectExpenseCategory }: CategoryCardProps) {
  const [tab, setTab] = useState<Tab>('expense')
  const breakdown =
    tab === 'expense'
      ? data.expenseCategories
      : tab === 'income'
        ? data.incomeCategories
        : data.paymentMethods
  const rows = toRows(breakdown)
  const slices: DonutDrawSlice[] = rows.map((r) => ({
    name: r.name,
    amount: r.amount,
    color: r.color,
  }))
  const description = describeBreakdown(TAB_TITLE[tab], breakdown)

  return (
    <section aria-labelledby="stats-category" className="mt-4 rounded-2xl border bg-card p-4">
      <h2 id="stats-category" className="mb-3 text-body-m font-bold">
        카테고리 분석
      </h2>
      <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} label="분석 기준" />

      {rows.length === 0 ? (
        <p className="py-8 text-center text-body-d text-muted-foreground">
          {tab === 'income' ? '수입' : '지출'} 기록이 없어요
        </p>
      ) : (
        <>
          <div
            role="img"
            aria-label={description}
            className="relative mx-auto mt-4"
            style={{ width: DONUT_SIZE, height: DONUT_SIZE }}
          >
            <div aria-hidden="true">
              <Suspense
                fallback={
                  <div
                    className="rounded-full bg-muted motion-safe:animate-pulse"
                    style={{ width: DONUT_SIZE, height: DONUT_SIZE }}
                  />
                }
              >
                <DonutChart slices={slices} />
              </Suspense>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
            >
              <span className="text-caption text-muted-foreground">총 {TAB_TITLE[tab]}</span>
              <span className="text-body-m font-bold tabular-nums">
                {compactWon(breakdown.total)}원
              </span>
            </div>
          </div>

          <ul className="mt-3">
            {rows.map((row) => {
              const content = (
                <>
                  <i
                    className="h-3 w-3 flex-none rounded-sm"
                    style={{ background: row.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate text-body-d">{row.name}</span>
                  <span className="w-10 flex-none text-right text-label text-muted-foreground tabular-nums">
                    {row.percent}%
                  </span>
                  <span className="w-24 flex-none text-right text-label tabular-nums">
                    {formatWon(row.amount)}
                  </span>
                </>
              )
              const interactive = tab === 'expense' && !row.other
              return (
                <li key={row.name}>
                  {interactive ? (
                    <button
                      type="button"
                      onClick={() => onSelectExpenseCategory(row.name)}
                      aria-label={`${row.name} ${formatWon(row.amount)}, 내역 보기`}
                      className="flex h-touch-min w-full items-center gap-2 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="flex h-touch-min items-center gap-2">{content}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
