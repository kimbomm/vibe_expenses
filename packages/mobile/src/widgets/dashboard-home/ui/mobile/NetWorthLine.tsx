import { ChevronRight } from 'lucide-react'
import type { NetWorthSummary } from '@vibe/core/features/home-summary/model/useNetWorthSummary'
import { unreadableAmountNotice } from '@vibe/core/lib/utils'
import { formatWon } from '../../../../shared/formatWon'

interface NetWorthLineProps {
  summary: NetWorthSummary
  onOpen: () => void
}

/** 홈 맨 아래 순자산 한 줄. 자산 탭으로 이동한다. 자산을 받기 전에도 같은 높이를 둔다 */
export function NetWorthLine({ summary, onOpen }: NetWorthLineProps) {
  const { loaded, count, net, assets, liabilities, unreadableCount } = summary
  // 잔액을 읽을 수 없는 자산이 있으면 합계가 불완전하다는 안내를 자산·부채 줄 자리에 보인다(높이 그대로)
  const notice = unreadableAmountNotice(unreadableCount)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mt-4 flex h-[88px] w-full items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
    >
      <span className="min-w-0">
        <span className="block text-label text-muted-foreground">순자산</span>
        {!loaded ? (
          <span
            aria-hidden="true"
            className="mt-1 block h-6 w-40 rounded-md bg-muted motion-safe:animate-pulse"
          />
        ) : count === 0 ? (
          <span className="block text-body-m font-medium">자산을 등록해 보세요</span>
        ) : (
          <>
            <span className="block text-title-lg font-bold tabular-nums">
              {net < 0 ? '−' : ''}
              {formatWon(net)}
            </span>
            <span className="block truncate text-caption text-muted-foreground tabular-nums">
              {notice ?? `자산 ${formatWon(assets)} · 부채 ${formatWon(liabilities)}`}
            </span>
          </>
        )}
      </span>
      <ChevronRight className="h-5 w-5 flex-none text-muted-foreground" aria-hidden="true" />
    </button>
  )
}
