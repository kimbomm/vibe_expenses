import { cn, getCategoryColor } from '@vibe/core/lib/utils'
import type { TopCategory } from '@vibe/core/features/home-summary/lib/summarizeMonth'
import { formatWon } from '../../../../shared/formatWon'
import { HomeCard, SkeletonBar } from './HomeSection'

interface TopCategoriesCardProps {
  /** null이면 로딩 */
  categories: TopCategory[] | null
  failed: boolean
  onSelect: (category: string) => void
  onOpenStatistics: () => void
}

const ROWS = 3
/** 행 44px × 3 + 간격 → 항목이 1~3개여도 카드 높이가 같다 */
const BODY = 'flex min-h-[148px] flex-col gap-1 px-3 pb-4'

export function TopCategoriesCard({
  categories,
  failed,
  onSelect,
  onOpenStatistics,
}: TopCategoriesCardProps) {
  return (
    <HomeCard title="많이 쓴 곳" action={{ label: '통계 보기', onClick: onOpenStatistics }}>
      {failed ? (
        <div className={cn(BODY, 'items-center justify-center text-body-d text-muted-foreground')}>
          불러오지 못했어요
        </div>
      ) : categories === null ? (
        <div className={BODY} aria-busy="true">
          {Array.from({ length: ROWS }, (_, i) => (
            <div key={i} className="flex h-11 items-center gap-3 px-2">
              <SkeletonBar className="h-4 w-14" />
              <SkeletonBar className="h-2 flex-1" />
              <SkeletonBar className="h-4 w-20" />
            </div>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className={cn(BODY, 'items-center justify-center text-body-d text-muted-foreground')}>
          이 달에는 지출이 없어요
        </div>
      ) : (
        <ul className={BODY}>
          {categories.map((item) => (
            <li key={item.category}>
              <button
                type="button"
                onClick={() => onSelect(item.category)}
                aria-label={`${item.category} ${formatWon(item.amount)}, 거래 내역에서 보기`}
                className="flex h-11 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <span className="w-16 shrink-0 truncate text-body-d">{item.category}</span>
                <span
                  className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      'block h-full rounded-full',
                      getCategoryColor(item.category).bgClass
                    )}
                    style={{ width: `${item.share * 100}%`, minWidth: 4 }}
                  />
                </span>
                <span className="w-10 shrink-0 text-right text-caption text-muted-foreground tabular-nums">
                  {Math.round(item.share * 100)}%
                </span>
                <span className="w-28 shrink-0 text-right text-label tabular-nums">
                  {formatWon(item.amount)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </HomeCard>
  )
}
