import { ChevronRight } from 'lucide-react'
import { assetDisplayName } from '@vibe/core/entities/asset/lib/assetHistory'
import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import type { Asset } from '@vibe/core/types'
import { formatWon } from '../../../../shared/formatWon'
import { firstGrapheme } from '@vibe/core/lib/utils/firstGrapheme'

/** 행 높이. 스켈레톤·스와이프 버튼 높이와 같아야 한다(버튼 64×56 = 44px 이상) */
export const ASSET_ROW_HEIGHT = 56

/** 부채를 색이 아닌 글자 배지로 알린다(빨강은 초과·오류 전용) */
export function LiabilityBadge({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-[18px] flex-none items-center rounded-md bg-secondary px-1.5 text-caption font-bold text-secondary-foreground ${className ?? ''}`}
    >
      부채
    </span>
  )
}

interface AssetRowProps {
  asset: Asset
  isLiability: boolean
  onOpen: () => void
}

/** 자산 한 행(56px): 대분류 첫 글자 아이콘, 이름, 종류(부채는 배지), 금액. 금액은 항상 기본 글자색 */
export function AssetRow({ asset, isLiability, onOpen }: AssetRowProps) {
  const color = getCategoryColor(asset.category1)
  // 복호화되지 못한 이름(암호문)은 화면에 내지 않는다
  const name = assetDisplayName(asset.name)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full items-center gap-3 px-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset"
    >
      <span
        aria-hidden="true"
        className="grid h-10 w-10 flex-none place-items-center rounded-full text-body-d font-bold"
        style={{ backgroundColor: `color-mix(in srgb, ${color.cssVar} 20%, transparent)` }}
      >
        {firstGrapheme(asset.category1)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-m font-medium">{name}</span>
        <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <span className="truncate">
            {asset.category1} · {asset.category2}
          </span>
          {isLiability ? <LiabilityBadge /> : null}
        </span>
      </span>
      <span className="flex-none text-body-m font-bold tabular-nums">
        {formatWon(asset.balance)}
      </span>
      <ChevronRight className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
    </button>
  )
}
