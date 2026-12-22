import { useMemo, useState } from 'react'
import { Pie, PieChart, ResponsiveContainer } from 'recharts'
import { cn } from '@vibe/core/lib/utils'
import type { StatisticsData } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import {
  assignChartColors,
  CHART_NAMED_COUNT,
  CHART_OTHER_KEY,
  toDonutSlices,
} from '@vibe/core/features/statistics/lib/chartColors'
import { SegmentedControl } from '@vibe/ui-desktop/segmented-control'
import { formatWon } from '../../../../shared/formatWon'
import { compactWon } from '@vibe/core/lib/utils/compactWon'
import { chartBg, chartVar } from '../../lib/chartColors'
import { CardMessage, SkeletonBar, StatsCard } from './StatsCard'

export type AnalysisTab = 'expense' | 'income' | 'payment'

const TAB_OPTIONS: { value: AnalysisTab; label: string }[] = [
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
  { value: 'payment', label: '결제수단' },
]

const TAB_COPY: Record<AnalysisTab, { total: string; empty: string }> = {
  expense: { total: '총 지출', empty: '이 달에는 지출이 없어요' },
  income: { total: '총 수입', empty: '이 달에는 수입이 없어요' },
  payment: { total: '총 지출', empty: '이 달에는 지출이 없어요' },
}

const DONUT_SIZE = 176
const BODY_MIN_H = 'min-h-[216px]'

interface CategoryCardProps {
  /** null이면 로딩 */
  data: StatisticsData | null
  tab: AnalysisTab
  onTabChange: (tab: AnalysisTab) => void
  /** 지출 카테고리를 누르면 그 달·카테고리 내역을 연다 */
  onSelectCategory: (category: string) => void
}

export function CategoryCard({ data, tab, onTabChange, onSelectCategory }: CategoryCardProps) {
  const [hovered, setHovered] = useState<string | null>(null)

  const breakdown = data
    ? tab === 'income'
      ? data.incomeCategories
      : tab === 'payment'
        ? data.paymentMethods
        : data.expenseCategories
    : null
  const items = useMemo(() => assignChartColors(breakdown?.slices ?? []), [breakdown])
  const slices = useMemo(() => toDonutSlices(items), [items])
  const total = breakdown?.total ?? 0
  // 내역 필터는 지출 카테고리만 받는다(수입·결제수단 행은 누를 수 없다)
  const clickable = tab === 'expense'

  const chartData = slices.map((slice) => ({
    ...slice,
    fill: chartVar(slice.colorIndex),
    fillOpacity: hovered === null || hovered === slice.key ? 1 : 0.35,
  }))

  return (
    <StatsCard
      title="카테고리 분석"
      aside={
        <SegmentedControl
          aria-label="분석 기준"
          value={tab}
          onChange={onTabChange}
          options={TAB_OPTIONS}
          className="w-52 [&_button]:h-7 [&_button]:text-caption"
        />
      }
    >
      {data === null ? (
        <div className={cn('flex items-center gap-5 px-5 pb-5', BODY_MIN_H)} aria-busy="true">
          <SkeletonBar className="h-44 w-44 shrink-0 rounded-full" />
          <div className="space-y-3 flex-1">
            {Array.from({ length: 4 }, (_, i) => (
              <SkeletonBar key={i} className="h-5 w-full" />
            ))}
          </div>
        </div>
      ) : items.length === 0 ? (
        <CardMessage className={BODY_MIN_H}>{TAB_COPY[tab].empty}</CardMessage>
      ) : (
        <div className={cn('flex items-center gap-5 px-5 pb-5', BODY_MIN_H)}>
          <div
            className="relative shrink-0"
            style={{ width: DONUT_SIZE, height: DONUT_SIZE }}
            aria-hidden="true"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 176, height: 176 }}
            >
              <PieChart accessibilityLayer={false}>
                <Pie
                  data={chartData}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={86}
                  startAngle={90}
                  endAngle={-270}
                  stroke="hsl(var(--card))"
                  strokeWidth={2}
                  isAnimationActive={false}
                  style={clickable ? { cursor: 'pointer' } : undefined}
                  onMouseEnter={(_, index) => setHovered(slices[index]?.key ?? null)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={(_, index) => {
                    const slice = slices[index]
                    if (clickable && slice && slice.key === slice.name) onSelectCategory(slice.name)
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-caption text-muted-foreground">{TAB_COPY[tab].total}</span>
              <strong className="text-title font-bold tabular-nums">{compactWon(total)}원</strong>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <table className="w-full table-fixed text-body-d">
              <caption className="sr-only">
                {TAB_OPTIONS.find((o) => o.value === tab)?.label}별 금액과 비율
              </caption>
              <colgroup>
                <col />
                <col className="w-28" />
                <col className="w-12" />
              </colgroup>
              <tbody>
                {slices.map((item) => {
                  const key = item.key
                  // 묶은 "기타 N개" 행은 이동하지 않는다
                  const rowClickable = clickable && key !== CHART_OTHER_KEY
                  // 퍼센트는 core가 합 100으로 맞춘 값. 묶은 "기타" 행은 100에서 상위 합을 뺀다(모바일과 같다)
                  const percent =
                    key === CHART_OTHER_KEY
                      ? 100 -
                        items.slice(0, CHART_NAMED_COUNT).reduce((sum, s) => sum + s.percent, 0)
                      : (items.find((s) => s.name === item.name)?.percent ?? 0)
                  const label = (
                    <>
                      <i
                        className={cn('h-2.5 w-2.5 shrink-0 rounded-sm', chartBg(item.colorIndex))}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.name}</span>
                    </>
                  )
                  return (
                    <tr
                      key={item.key}
                      className={cn(
                        'h-10 border-b last:border-b-0',
                        rowClickable && 'hover:bg-accent'
                      )}
                      onMouseEnter={() => setHovered(key)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={rowClickable ? () => onSelectCategory(item.name) : undefined}
                    >
                      <th scope="row" className="min-w-0 pl-1 text-left font-normal">
                        {rowClickable ? (
                          <button
                            type="button"
                            className="flex h-10 w-full min-w-0 items-center gap-2 text-left focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
                            aria-label={`${item.name} ${formatWon(item.amount)}, 거래 내역에서 보기`}
                            onFocus={() => setHovered(key)}
                            onBlur={() => setHovered(null)}
                          >
                            {label}
                          </button>
                        ) : (
                          <span className="flex min-w-0 items-center gap-2">{label}</span>
                        )}
                      </th>
                      <td className="truncate text-right tabular-nums">{formatWon(item.amount)}</td>
                      <td className="pr-1 text-right text-caption text-muted-foreground tabular-nums">
                        {percent}%
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </StatsCard>
  )
}
