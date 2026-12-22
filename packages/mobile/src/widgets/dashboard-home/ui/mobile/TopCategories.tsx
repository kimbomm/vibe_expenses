import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import type { TopCategory } from '@vibe/core/features/home-summary/lib/summarizeMonth'
import { formatWon } from '../../../../shared/formatWon'

interface TopCategoriesProps {
  loading: boolean
  categories: TopCategory[]
  /** 행을 누르면 내역이 그 카테고리 필터로 열린다 */
  onSelect: (category: string) => void
}

/** 행 3줄 높이(56px)와 간격(16px)을 미리 잡아 둬서 카테고리 수가 달라도 아래가 밀리지 않는다 */
const ROW_HEIGHT = 56
const BODY_MIN_HEIGHT = 3 * ROW_HEIGHT + 2 * 16

/** 많이 쓴 곳 상위 3개. 막대는 그 달 지출에서 차지하는 비율 */
export function TopCategories({ loading, categories, onSelect }: TopCategoriesProps) {
  return (
    <section aria-labelledby="home-top" className="mt-4 rounded-2xl border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="home-top" className="text-body-m font-bold">
          많이 쓴 곳
        </h2>
        <span className="text-label text-muted-foreground">자세히는 통계</span>
      </div>
      <div className="space-y-4" style={{ minHeight: BODY_MIN_HEIGHT }}>
        {loading ? (
          [0, 1, 2].map((i) => (
            <div
              key={i}
              aria-hidden="true"
              style={{ height: ROW_HEIGHT }}
              className="flex flex-col justify-center gap-3 motion-safe:animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-20 rounded-md bg-muted" />
                <div className="h-3.5 w-24 rounded-md bg-muted" />
              </div>
              <div className="h-2 rounded-full bg-muted" />
            </div>
          ))
        ) : categories.length === 0 ? (
          <p className="py-3 text-body-d text-muted-foreground">지출 기록이 없어요</p>
        ) : (
          categories.map((item) => (
            <button
              key={item.category}
              type="button"
              onClick={() => onSelect(item.category)}
              aria-label={`${item.category} ${formatWon(item.amount)}, 내역 보기`}
              style={{ height: ROW_HEIGHT }}
              className="flex w-full flex-col justify-center gap-2 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 flex-1 truncate text-body-d">{item.category}</span>
                <span className="flex-none text-body-d font-medium tabular-nums">
                  {formatWon(item.amount)}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <span
                    className={`block h-full rounded-full ${getCategoryColor(item.category).bgClass}`}
                    style={{ width: `max(${item.share * 100}%, 4px)` }}
                  />
                </span>
                <span className="w-9 flex-none text-right text-caption text-muted-foreground tabular-nums">
                  {Math.round(item.share * 100)}%
                </span>
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  )
}
