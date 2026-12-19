import { lazy, Suspense, useState } from 'react'
import { Button } from '@vibe/ui-mobile/Button'
import type { TrendPoint } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import type { MonthStatus } from '@vibe/core/entities/transaction/model/useMonthTransactions'
import { formatWon } from '../../../../shared/formatWon'

// recharts는 통계 화면에서만, 그리고 숫자 문구가 먼저 보인 뒤에 불러온다
const TrendChart = lazy(() => import('./TrendChart'))

const CHART_HEIGHT = 160

interface TrendCardProps {
  status: MonthStatus
  trend: TrendPoint[]
  /** 차트의 텍스트 대체 요약 */
  description: string
  /** 다른 달에서 합계에 못 넣은 항목 안내 */
  unreadableNotice: string | null
  onRetry: () => void
}

function Skeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-lg bg-muted motion-safe:animate-pulse"
      style={{ height: CHART_HEIGHT }}
    />
  )
}

/** 최근 6개월 수입·지출. 범례 텍스트 + 선택한 달의 값 문구 + 스크린 리더용 표로 색에만 기대지 않는다 */
export function TrendCard({
  status,
  trend,
  description,
  unreadableNotice,
  onRetry,
}: TrendCardProps) {
  const [focused, setFocused] = useState<string | null>(null)
  const found = trend.findIndex((p) => p.month === focused)
  const activeIndex = found >= 0 ? found : trend.length - 1
  const focus = trend[activeIndex] ?? null

  return (
    <section aria-labelledby="stats-trend" className="mt-4 rounded-2xl border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="stats-trend" className="text-body-m font-bold">
          최근 6개월
        </h2>
        <span className="flex items-center gap-3 text-label text-muted-foreground">
          <span className="flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-sm bg-income" aria-hidden="true" />
            수입
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden="true" />
            지출
          </span>
        </span>
      </div>

      {status === 'loading' ? (
        <div role="status" aria-label="불러오는 중">
          <Skeleton />
        </div>
      ) : status === 'error' ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 text-center"
          style={{ height: CHART_HEIGHT }}
        >
          <p className="text-body-d text-muted-foreground">추세를 불러오지 못했어요</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            다시 시도
          </Button>
        </div>
      ) : (
        <>
          <div role="img" aria-label={description}>
            <div aria-hidden="true">
              <Suspense fallback={<Skeleton />}>
                <TrendChart
                  trend={trend}
                  focusIndex={activeIndex}
                  onFocus={(i) => setFocused(trend[i]?.month ?? null)}
                />
              </Suspense>
            </div>
          </div>
          {focus ? (
            <p className="mt-2 text-label text-muted-foreground tabular-nums">
              {focus.label} 수입 {formatWon(focus.income)} · 지출 {formatWon(focus.expense)}
            </p>
          ) : null}
          <table className="sr-only">
            <caption>월별 수입과 지출</caption>
            <thead>
              <tr>
                <th scope="col">월</th>
                <th scope="col">수입</th>
                <th scope="col">지출</th>
              </tr>
            </thead>
            <tbody>
              {trend.map((p) => (
                <tr key={p.month}>
                  <th scope="row">{p.label}</th>
                  <td>{formatWon(p.income)}</td>
                  <td>{formatWon(p.expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {unreadableNotice ? (
            <p role="status" className="mt-1 text-caption text-muted-foreground">
              앞선 달 · {unreadableNotice}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}
