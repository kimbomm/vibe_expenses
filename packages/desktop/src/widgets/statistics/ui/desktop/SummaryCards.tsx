import { cn } from '@vibe/core/lib/utils'
import { formatSignedWon, formatWon } from '../../../../shared/formatWon'
import {
  compare,
  describeExpenseComparison,
  type StatisticsData,
} from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { SkeletonBar } from './StatsCard'

const CARD = 'rounded-xl border bg-card p-5 text-card-foreground'
const LABEL = 'h-[18px] text-label text-muted-foreground'
const AMOUNT = 'mt-1 h-8 truncate text-[22px] leading-8 font-bold tabular-nums'
const SUB = 'mt-2 h-5 truncate text-caption leading-5 text-muted-foreground'

interface SummaryCardsProps {
  /** null이면 로딩 */
  data: StatisticsData | null
}

function Skeleton() {
  return (
    <>
      <SkeletonBar className={cn(AMOUNT, 'w-32 !truncate')} />
      <SkeletonBar className={cn(SUB, 'w-24')} />
    </>
  )
}

/** 전월 합계를 아직 못 읽었으면 빈 줄(높이 유지), 전월이 0이면 "전월 기록 없음" */
function compareText(current: number, previous: number | undefined, incomplete: boolean) {
  if (previous === undefined) return '\u00a0'
  return describeExpenseComparison(compare(current, previous, incomplete)) ?? '전월 기록 없음'
}

export function SummaryCards({ data }: SummaryCardsProps) {
  const totals = data?.totals ?? null
  const prev = data?.previousTotals
  // 이번 달이나 전월에 읽을 수 없는 금액이 있으면 비교가 불완전하다(core와 같은 기준)
  const incomplete = (totals?.unreadableCount ?? 0) > 0 || (prev?.unreadableCount ?? 0) > 0
  const rate = data?.metrics.savingsRate ?? null
  const perDay = data?.metrics.avgExpensePerDay ?? null

  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <div className={CARD}>
        <div className={LABEL}>수입</div>
        {data && totals ? (
          <>
            <div className={cn(AMOUNT, 'text-income')}>
              {totals.income > 0 ? formatWon(totals.income, '+') : formatWon(0)}
            </div>
            <div className={SUB}>{compareText(totals.income, prev?.income, incomplete)}</div>
          </>
        ) : (
          <Skeleton />
        )}
      </div>

      <div className={CARD}>
        <div className={LABEL}>지출</div>
        {data && totals ? (
          <>
            <div className={AMOUNT}>
              {totals.expense > 0 ? formatWon(totals.expense, '−') : formatWon(0)}
            </div>
            <div className={SUB}>{compareText(totals.expense, prev?.expense, incomplete)}</div>
          </>
        ) : (
          <Skeleton />
        )}
      </div>

      <div className={CARD}>
        <div className={LABEL}>순수입</div>
        {totals ? (
          <>
            {/* 수입보다 더 쓴 경우(초과)만 빨강 */}
            <div className={cn(AMOUNT, totals.net < 0 && 'text-expense')}>
              {formatSignedWon(totals.net)}
            </div>
            <div className={SUB}>
              {rate === null
                ? '수입 − 지출'
                : rate < 0
                  ? '수입보다 더 썼어요'
                  : `저축률 ${Math.round(rate * 100)}%`}
            </div>
          </>
        ) : (
          <Skeleton />
        )}
      </div>

      <div className={CARD}>
        <div className={LABEL}>거래 건수</div>
        {totals ? (
          <>
            <div className={AMOUNT}>{totals.count}건</div>
            <div className={SUB}>
              {perDay === null ? '\u00a0' : `하루 평균 지출 ${formatWon(perDay)}`}
            </div>
          </>
        ) : (
          <Skeleton />
        )}
      </div>
    </div>
  )
}
