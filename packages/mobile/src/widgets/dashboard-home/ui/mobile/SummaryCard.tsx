import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import type { HomeSummary } from '@vibe/core/features/home-summary/model/useHomeSummary'
import { formatSignedWon, formatWon } from '../../../../shared/formatWon'

/** 로딩·완료·오류가 모두 같은 높이라 데이터가 와도 아래가 밀리지 않는다(CLS) */
const CARD_HEIGHT = 'h-[176px]'

interface SummaryCardProps {
  month: number
  summary: HomeSummary
}

/** 이번 달 얼마 썼나. hero 토큰 바탕(라이트·다크 동일)이라 글자는 항상 밝은 색 */
export function SummaryCard({ month, summary }: SummaryCardProps) {
  const { status, income, expense, net, spentRatio, count, retry } = summary

  if (status === 'error') {
    return (
      <div className={`${CARD_HEIGHT} overflow-hidden rounded-2xl border bg-card`}>
        <ErrorState onRetry={retry} />
      </div>
    )
  }

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-label="불러오는 중"
        className={`${CARD_HEIGHT} rounded-2xl bg-hero p-5 motion-safe:animate-pulse`}
      >
        <div className="h-[18px] w-20 rounded-md bg-white/15" />
        <div className="mt-[11px] h-7 w-44 rounded-md bg-white/15" />
        <div className="mt-5 h-2 rounded-full bg-white/15" />
        <div className="mt-3 h-[18px] w-3/5 rounded-md bg-white/15" />
        <div className="mt-1 h-[18px] w-2/5 rounded-md bg-white/15" />
      </div>
    )
  }

  const over = spentRatio !== null && spentRatio > 1
  const percent = spentRatio === null ? 0 : Math.min(spentRatio, 1) * 100

  let caption: string
  if (count === 0) caption = '아직 기록이 없어요'
  else if (spentRatio === null) caption = '수입 기록이 없어요'
  else if (over) caption = `수입보다 ${formatWon(expense - income)} 더 썼어요`
  else caption = `수입의 ${Math.round(spentRatio * 100)}%를 썼어요`

  return (
    <section
      aria-label={`${month}월 요약`}
      className={`${CARD_HEIGHT} rounded-2xl bg-hero p-5 text-white`}
    >
      <p className="text-label opacity-80">{month}월 지출</p>
      <p className="text-amount-xl font-bold tabular-nums">{formatWon(expense)}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
        <div
          className={
            over ? 'h-full rounded-full bg-hero-expense' : 'h-full rounded-full bg-primary-bright'
          }
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between gap-3 text-label">
        <span className={over ? 'text-hero-expense' : 'opacity-90'}>{caption}</span>
        <span className="flex-none tabular-nums">
          수입 <span className="text-hero-income">{formatWon(income)}</span>
        </span>
      </div>
      <p className="mt-1 text-label tabular-nums opacity-90">순수입 {formatSignedWon(net)}</p>
    </section>
  )
}
