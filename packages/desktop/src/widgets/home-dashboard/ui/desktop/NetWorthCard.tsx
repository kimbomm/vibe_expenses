import type { NetWorthSummary } from '@vibe/core/features/home-summary/model/useNetWorthSummary'
import { unreadableAmountNotice } from '@vibe/core/lib/utils'
import { Button } from '@vibe/ui-desktop/button'
import { formatWon } from '../../../../shared/formatWon'
import { HomeCard, SkeletonBar } from './HomeSection'

interface NetWorthCardProps {
  netWorth: NetWorthSummary
  canEdit: boolean
  onOpenAssets: () => void
}

const BODY = 'flex min-h-[96px] flex-col px-5 pb-5 lg:min-h-[148px]'

export function NetWorthCard({ netWorth, canEdit, onOpenAssets }: NetWorthCardProps) {
  const empty = netWorth.count === 0
  // 잔액을 읽을 수 없는 자산은 합계에서 빠진다. 합계가 불완전하다는 한 줄
  const notice = unreadableAmountNotice(netWorth.unreadableCount)
  return (
    <HomeCard title="자산" action={{ label: '자산 보기', onClick: onOpenAssets }}>
      {!netWorth.loaded ? (
        <div className={BODY} aria-busy="true">
          <SkeletonBar className="h-[18px] w-14" />
          <SkeletonBar className="mt-1 h-8 w-40" />
          <SkeletonBar className="mt-2 h-5 w-56" />
        </div>
      ) : empty ? (
        <div className={`${BODY} items-start justify-center gap-3`}>
          <span className="text-body-d text-muted-foreground">아직 등록한 자산이 없어요</span>
          {canEdit ? (
            <Button size="sm" variant="outline" onClick={onOpenAssets}>
              자산 등록하기
            </Button>
          ) : null}
        </div>
      ) : (
        <div className={BODY}>
          <div className="h-[18px] text-label text-muted-foreground">순자산</div>
          <div className="mt-1 h-8 truncate text-[22px] leading-8 font-bold tabular-nums xl:text-[24px]">
            {formatWon(netWorth.net, netWorth.net < 0 ? '−' : undefined)}
          </div>
          <div className="mt-2 text-caption leading-5 text-muted-foreground">
            자산 {formatWon(netWorth.assets)} · 부채 {formatWon(netWorth.liabilities)}
          </div>
          {notice ? (
            <div className="text-caption leading-5 text-muted-foreground">{notice}</div>
          ) : null}
        </div>
      )}
    </HomeCard>
  )
}
