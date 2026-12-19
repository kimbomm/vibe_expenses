import { cn } from '@vibe/core/lib/utils'
import { formatSignedWon, formatWon } from '../../../../shared/formatWon'
import { changeRate, dailyAverage, describeChange, type MonthTotals } from '../../lib/statistics'
import { SkeletonBar } from './StatsCard'

const CARD = 'rounded-xl border bg-card p-5 text-card-foreground'
const LABEL = 'h-[18px] text-label text-muted-foreground'
const AMOUNT = 'mt-1 h-8 truncate text-[22px] leading-8 font-bold tabular-nums'
const SUB = 'mt-2 h-5 truncate text-caption leading-5 text-muted-foreground'

interface SummaryCardsProps {
  /** null이면 로딩 */
  totals: MonthTotals | null
  /** 전월 합계. 아직 못 읽었으면 null(비교 문구를 비운다) */
  prevTotals: MonthTotals | null
  month: string
  now: Date
}

function Skeleton() {
  return (
    <>
      <SkeletonBar className={cn(AMOUNT, 'w-32 !truncate')} />
      <SkeletonBar className={cn(SUB, 'w-24')} />
    </>
  )
}

export function SummaryCards({ totals, prevTotals, month, now }: SummaryCardsProps) {
  const compare = (current: number, previous: number | undefined) =>
    previous === undefined ? ' ' : describeChange(changeRate(current, previous))
  const savingRate =
    totals && totals.income > 0 ? Math.round((totals.net / totals.income) * 100) : null

  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <div className={CARD}>
        <div className={LABEL}>수입</div>
        {totals ? (
          <>
            <div className={cn(AMOUNT, 'text-income')}>
              {totals.income > 0 ? formatWon(totals.income, '+') : formatWon(0)}
            </div>
            <div className={SUB}>{compare(totals.income, prevTotals?.income)}</div>
          </>
        ) : (
          <Skeleton />
        )}
      </div>

      <div className={CARD}>
        <div className={LABEL}>지출</div>
        {totals ? (
          <>
            <div className={AMOUNT}>
              {totals.expense > 0 ? formatWon(totals.expense, '−') : formatWon(0)}
            </div>
            <div className={SUB}>{compare(totals.expense, prevTotals?.expense)}</div>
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
              {savingRate === null
                ? '수입 − 지출'
                : savingRate < 0
                  ? '수입보다 더 썼어요'
                  : `저축률 ${savingRate}%`}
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
              하루 평균 지출 {formatWon(Math.round(dailyAverage(totals.expense, month, now)))}
            </div>
          </>
        ) : (
          <Skeleton />
        )}
      </div>
    </div>
  )
}
