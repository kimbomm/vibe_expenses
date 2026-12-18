import { cn } from '@vibe/core/lib/utils'
import type { MonthSummary } from '@vibe/core/features/home-dashboard/model/dashboardSummary'
import { formatSignedWon, formatWon } from '../../../../shared/formatWon'
import { SkeletonBar } from './HomeSection'

/** 세 카드가 같은 높이를 갖도록 줄마다 높이를 고정한다(로딩 전후 CLS 방지) */
const CARD = 'rounded-xl border p-5'
const LABEL = 'h-[18px] text-label'
const AMOUNT = 'mt-1 h-8 truncate text-[22px] leading-8 font-bold tabular-nums xl:text-[24px]'
const SUB = 'mt-2 h-5 text-caption leading-5'

function heroCaption(summary: MonthSummary): string {
  if (summary.income === 0 && summary.expense === 0) return '이번 달 기록이 없어요'
  if (summary.income === 0) return '수입 기록이 없어요'
  if (summary.overspent) return `수입보다 ${formatWon(summary.expense - summary.income)} 더 썼어요`
  return `수입의 ${summary.spentPercent}%를 썼어요`
}

export function HomeSummaryCards({ summary }: { summary: MonthSummary | null }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <div className={cn(CARD, 'bg-card text-card-foreground')}>
        <div className={cn(LABEL, 'text-muted-foreground')}>수입</div>
        {summary ? (
          <>
            <div className={cn(AMOUNT, 'text-income')}>
              {summary.income > 0 ? formatWon(summary.income, '+') : formatWon(0)}
            </div>
            <div className={cn(SUB, 'text-muted-foreground')}>{summary.incomeCount}건</div>
          </>
        ) : (
          <>
            <SkeletonBar className={cn(AMOUNT, 'w-32 !truncate')} />
            <SkeletonBar className={cn(SUB, 'w-10')} />
          </>
        )}
      </div>

      <div className={cn(CARD, 'bg-card text-card-foreground')}>
        <div className={cn(LABEL, 'text-muted-foreground')}>지출</div>
        {summary ? (
          <>
            <div className={AMOUNT}>
              {summary.expense > 0 ? formatWon(summary.expense, '−') : formatWon(0)}
            </div>
            <div className={cn(SUB, 'text-muted-foreground')}>{summary.expenseCount}건</div>
          </>
        ) : (
          <>
            <SkeletonBar className={cn(AMOUNT, 'w-32 !truncate')} />
            <SkeletonBar className={cn(SUB, 'w-10')} />
          </>
        )}
      </div>

      {/* 요약 카드(시그니처): hero 토큰 바탕, 라이트·다크 같은 색 */}
      <div className={cn(CARD, 'border-transparent bg-hero text-white')}>
        <div className={cn(LABEL, 'text-white/80')}>순수입</div>
        {summary ? (
          <>
            <div className={AMOUNT}>{formatSignedWon(summary.net)}</div>
            <div className="mt-2 flex h-5 items-center" aria-hidden="true">
              {summary.spentPercent !== null ? (
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={cn(
                      'h-full rounded-full',
                      summary.overspent ? 'bg-expense' : 'bg-primary-bright'
                    )}
                    style={{ width: `${Math.min(summary.spentPercent, 100)}%` }}
                  />
                </div>
              ) : null}
            </div>
            <div className="mt-1 h-4 truncate text-caption leading-4 text-white/90">
              {heroCaption(summary)}
            </div>
          </>
        ) : (
          <>
            <div className={cn(AMOUNT, 'w-32 rounded bg-white/15 motion-safe:animate-pulse')} />
            <div className="mt-2 h-5" />
            <div className="mt-1 h-4 w-28 rounded bg-white/15 motion-safe:animate-pulse" />
          </>
        )}
      </div>
    </div>
  )
}
