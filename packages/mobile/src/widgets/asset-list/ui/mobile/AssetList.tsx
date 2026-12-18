import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { SwipeRow, type SwipeAction } from '@vibe/ui-mobile/SwipeRow'
import type { AssetGroup } from '@vibe/core/entities/asset/lib/assetGroups'
import type { Asset } from '@vibe/core/types'
import { formatWon } from '../../../../shared/formatWon'
import { ASSET_ROW_HEIGHT, AssetRow, LiabilityBadge } from './AssetRow'

interface AssetListProps {
  groups: AssetGroup[]
  /** 밀면 "수정" 하나만 열린다. false면 스와이프 없이 탭만(viewer) */
  swipeable: boolean
  onOpen: (asset: Asset) => void
  onEdit: (asset: Asset) => void
}

/**
 * 그룹 머리글(이름·합계) + 자산 행. 부채 그룹은 마지막이고 머리글과 행에 "부채" 배지가 있다.
 * 스와이프는 한 번에 한 행만 열리고, 삭제는 여기서 할 수 없다(상세 더보기의 확인 시트로만).
 */
export function AssetList({ groups, swipeable, onOpen, onEdit }: AssetListProps) {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <div className="-mx-4">
      {groups.map((group) => (
        <section key={group.category1} aria-label={group.category1}>
          <div className="flex items-baseline justify-between gap-3 border-b bg-background px-4 pt-4 pb-1.5 text-label">
            <span className="flex min-w-0 items-center gap-1.5 font-bold">
              <span className="truncate">{group.category1}</span>
              {group.isLiability && !group.category1.includes('부채') ? <LiabilityBadge /> : null}
            </span>
            <span className="flex-none text-muted-foreground tabular-nums">
              {formatWon(group.total)}
            </span>
          </div>
          <ul className="divide-y">
            {group.items.map((asset) => {
              const actions: SwipeAction[] = swipeable
                ? [
                    {
                      key: 'edit',
                      label: '수정',
                      tone: 'primary',
                      icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
                      onClick: () => onEdit(asset),
                    },
                  ]
                : []
              return (
                <li key={asset.id}>
                  <SwipeRow
                    actions={actions}
                    enabled={swipeable}
                    height={ASSET_ROW_HEIGHT}
                    open={openId === asset.id}
                    onOpenChange={(next) =>
                      setOpenId((current) =>
                        next ? asset.id : current === asset.id ? null : current
                      )
                    }
                  >
                    <AssetRow
                      asset={asset}
                      isLiability={group.isLiability}
                      onOpen={() => onOpen(asset)}
                    />
                  </SwipeRow>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
