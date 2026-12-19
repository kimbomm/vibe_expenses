import { lazy, Suspense, useState } from 'react'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { describeBreakdown } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import type {
  Breakdown,
  StatisticsData,
} from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import { formatCompactWon, formatWon } from '../../../../shared/formatWon'
import { DONUT_SIZE, type DonutSlice } from './chartTypes'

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
/** 색이 6개뿐이라 목록·도넛은 상위 6개까지 보이고 나머지는 "그 외"로 묶는다 */
const MAX_ROWS = 6
const OTHER_COLOR = 'hsl(var(--muted-foreground))'

interface Row {
  name: string
  amount: number
  share: number
  color: string
  /** 그 외 묶음은 눌러도 열 수 있는 내역이 없다 */
  other?: boolean
}

function toRows(breakdown: Breakdown): Row[] {
  const head = breakdown.slices.slice(0, MAX_ROWS).map((s) => ({
    name: s.name,
    amount: s.amount,
    share: s.share,
    color: getCategoryColor(s.name).cssVar,
  }))
  const rest = breakdown.slices.slice(MAX_ROWS)
  if (rest.length === 0) return head
  return [
    ...head,
    {
      name: `그 외 ${rest.length}개`,
      amount: rest.reduce((sum, s) => sum + s.amount, 0),
      share: rest.reduce((sum, s) => sum + s.share, 0),
      color: OTHER_COLOR,
      other: true,
    },
  ]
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
  const slices: DonutSlice[] = rows.map((r) => ({ name: r.name, amount: r.amount, color: r.color }))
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
                {formatCompactWon(breakdown.total)}원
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
                    {Math.round(row.share * 100)}%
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
