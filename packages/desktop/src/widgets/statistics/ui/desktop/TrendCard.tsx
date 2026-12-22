import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '@vibe/ui-desktop/button'
import { formatWon } from '../../../../shared/formatWon'
import { compactWon } from '@vibe/core/lib/utils/compactWon'
import type { TrendPoint } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { josa } from '@vibe/core/lib/utils/josa'
import { CardMessage, SkeletonBar, StatsCard } from './StatsCard'

const CHART_HEIGHT = 220
/** 수입은 income 토큰, 지출은 primary(흰 배경 6.3:1, 다크에서는 밝은 브랜드색). 색만으로 구분하지 않도록 범례 글자가 함께 있다 */
const INCOME_FILL = 'var(--income)'
const EXPENSE_FILL = 'hsl(var(--primary))'

interface TrendCardProps {
  /** null이면 로딩 */
  points: TrendPoint[] | null
  failed: boolean
  onRetry: () => void
  /** 추세의 이전 달에서 합계에서 빠진 건수 안내(없으면 null) */
  notice: string | null
}

function Legend() {
  return (
    <ul className="flex items-center gap-4 text-caption text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: INCOME_FILL }} aria-hidden />
        수입
      </li>
      <li className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: EXPENSE_FILL }} aria-hidden />
        지출
      </li>
    </ul>
  )
}

/** 마지막 두 달 지출을 말로 옮긴 한 줄(차트의 텍스트 대체이자 요약) */
function trendSummary(points: readonly TrendPoint[]): string {
  const current = points[points.length - 1]
  const previous = points[points.length - 2]
  if (!current) return ''
  if (!previous || previous.count === 0) {
    return `${current.label} 지출은 ${formatWon(current.expense)}이에요`
  }
  const diff = current.expense - previous.expense
  if (diff === 0)
    return `${current.label} 지출은 ${previous.label}${josa(previous.label, '와/과')} 같아요`
  return `${current.label} 지출은 ${previous.label}보다 ${formatWon(Math.abs(diff))} ${
    diff > 0 ? '많아요' : '적어요'
  }`
}

interface TooltipProps {
  active?: boolean
  label?: string | number
  payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown }>
}

function TrendTooltip({ active, label, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const income = payload.find((p) => p.dataKey === 'income')?.value
  const expense = payload.find((p) => p.dataKey === 'expense')?.value
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-caption text-popover-foreground shadow-md">
      <div className="mb-1 font-medium">{label}</div>
      <div className="tabular-nums">수입 {formatWon(Number(income))}</div>
      <div className="tabular-nums">지출 {formatWon(Number(expense))}</div>
    </div>
  )
}

export function TrendCard({ points, failed, onRetry, notice }: TrendCardProps) {
  return (
    <StatsCard title="최근 6개월" aside={<Legend />}>
      {failed ? (
        <CardMessage className="min-h-[220px]">
          추세를 불러오지 못했어요
          <Button size="sm" variant="outline" onClick={onRetry}>
            다시 시도
          </Button>
        </CardMessage>
      ) : points === null ? (
        <div className="px-5 pb-5" aria-busy="true">
          <SkeletonBar className="mb-3 h-5 w-64" />
          <SkeletonBar className="h-[220px] w-full" />
        </div>
      ) : (
        <div className="px-5 pb-5">
          <p className="mb-2 h-5 text-body-d text-muted-foreground">{trendSummary(points)}</p>
          {/* 차트는 그림이므로 보조기술에는 숨기고, 같은 값을 표로 준다 */}
          <div aria-hidden="true" style={{ height: CHART_HEIGHT }}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 640, height: 220 }}
            >
              <BarChart data={points} barGap={4} barCategoryGap="28%" accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                />
                <YAxis
                  width={48}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => compactWon(v)}
                  tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  content={<TrendTooltip />}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="income"
                  name="수입"
                  fill={INCOME_FILL}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="expense"
                  name="지출"
                  fill={EXPENSE_FILL}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>최근 6개월 수입과 지출</caption>
            <thead>
              <tr>
                <th scope="col">월</th>
                <th scope="col">수입</th>
                <th scope="col">지출</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.month}>
                  <th scope="row">{point.label}</th>
                  <td>{formatWon(point.income)}</td>
                  <td>{formatWon(point.expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {notice ? (
            <p className="mt-2 text-caption text-muted-foreground">앞선 달 · {notice}</p>
          ) : null}
        </div>
      )}
    </StatsCard>
  )
}
