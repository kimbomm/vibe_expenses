import type { NetWorthSummary } from '@vibe/core/features/home-dashboard/model/dashboardSummary'
import { Button } from '@vibe/ui-desktop/button'
import { formatSignedWon, formatWon } from '../../../../shared/formatWon'
import { HomeCard, SkeletonBar } from './HomeSection'

interface NetWorthCardProps {
  netWorth: NetWorthSummary
  status: 'loading' | 'ready' | 'error'
  canEdit: boolean
  onOpenAssets: () => void
  onRetry: () => void
}

const BODY = 'flex min-h-[96px] flex-col px-5 pb-5 lg:min-h-[148px]'

export function NetWorthCard({
  netWorth,
  status,
  canEdit,
  onOpenAssets,
  onRetry,
}: NetWorthCardProps) {
  const empty = netWorth.assets === 0 && netWorth.liabilities === 0
  return (
    <HomeCard title="자산" action={{ label: '자산 보기', onClick: onOpenAssets }}>
      {status === 'loading' ? (
        <div className={BODY} aria-busy="true">
          <SkeletonBar className="h-[18px] w-14" />
          <SkeletonBar className="mt-1 h-8 w-40" />
          <SkeletonBar className="mt-2 h-5 w-56" />
        </div>
      ) : status === 'error' ? (
        <div className={`${BODY} items-start justify-center gap-3`} role="alert">
          <span className="text-body-d text-muted-foreground">자산을 불러오지 못했어요</span>
          <Button size="sm" variant="outline" onClick={onRetry}>
            다시 시도
          </Button>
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
            {formatSignedWon(netWorth.net)}
          </div>
          <div className="mt-2 text-caption leading-5 text-muted-foreground">
            자산 {formatWon(netWorth.assets)} · 부채 {formatWon(netWorth.liabilities)}
          </div>
        </div>
      )}
    </HomeCard>
  )
}
