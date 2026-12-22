import type { StatisticsData } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { describeExpenseComparison } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { formatSignedWon, formatWon } from '../../../../shared/formatWon'

interface StatisticsSummaryProps {
  month: number
  data: StatisticsData
  /** 전월 비교를 아직 못 읽었으면 문구 자리만 비워 둔다 */
  comparisonPending: boolean
}

/**
 * 이번 달 요약: 지출(큰 금액, "−"와 기본 글자색), 전월 비교, 수입(초록)·순수입.
 * 초과(수입보다 더 씀)일 때만 빨강. 읽을 수 없는 금액이 있으면 한 줄 안내(중립색)
 */
export function StatisticsSummary({ month, data, comparisonPending }: StatisticsSummaryProps) {
  const { totals, unreadableNotice } = data
  // 전월 지출이 0이면 비율을 말하지 않는다
  const comparison =
    describeExpenseComparison(data.expenseComparison) ??
    (data.previousTotals && data.previousTotals.expense === 0 ? '전월 지출이 없어요' : null)
  const over = totals.net < 0 && totals.income > 0

  return (
    <section aria-label={`${month}월 요약`} className="rounded-2xl border bg-card p-4">
      <p className="text-label text-muted-foreground">{month}월 지출</p>
      <p className="text-amount-xl font-bold tabular-nums">{formatWon(totals.expense)}</p>
      <p className="mt-1 min-h-[18px] text-label text-muted-foreground">
        {comparisonPending ? '' : comparison}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3 border-t pt-3">
        <div>
          <dt className="text-label text-muted-foreground">수입</dt>
          <dd className="font-bold text-income tabular-nums">{formatWon(totals.income)}</dd>
        </div>
        <div>
          <dt className="text-label text-muted-foreground">순수입</dt>
          <dd className="font-bold tabular-nums">{formatSignedWon(totals.net)}</dd>
        </div>
      </dl>
      {over ? (
        <p className="mt-2 text-label font-medium text-expense">
          수입보다 {formatWon(-totals.net)} 더 썼어요
        </p>
      ) : null}
      {unreadableNotice ? (
        <p role="status" className="mt-2 text-label text-muted-foreground">
          {unreadableNotice}
        </p>
      ) : null}
    </section>
  )
}
