import type { Asset } from '../model/types'
import { isLiabilityCategory } from '../../../lib/utils/asset'
import type { CategoryMap } from '../../../types'

export interface AssetSummary {
  /** 활성 자산 중 부채가 아닌 것의 합 */
  assets: number
  /** 활성 부채의 합(양수) */
  liabilities: number
  /** assets - liabilities */
  net: number
  /** 활성 자산·부채 개수 */
  count: number
}

export interface AssetGroup {
  category1: string
  isLiability: boolean
  /** 그룹 안 금액(절댓값)의 합 */
  total: number
  items: Asset[]
}

/**
 * 화면과 순자산에 반영하는 자산. 비활성화 기능은 없지만 옛 데이터에 비활성 자산이 남아 있을 수 있어,
 * 홈 순자산과 같게 목록·합계에서 제외한다
 */
export function activeAssets(assets: readonly Asset[]): Asset[] {
  return assets.filter((a) => a.isActive)
}

function absBalance(asset: Asset): number {
  return Math.abs(Number(asset.balance) || 0)
}

/** 순자산 요약. 홈(useNetWorthSummary)과 자산 화면이 같은 함수를 쓴다 */
export function summarizeAssets(assets: readonly Asset[], categories?: CategoryMap): AssetSummary {
  let assetTotal = 0
  let liabilityTotal = 0
  const active = activeAssets(assets)
  for (const asset of active) {
    if (isLiabilityCategory(asset.category1, categories)) liabilityTotal += absBalance(asset)
    else assetTotal += absBalance(asset)
  }
  return {
    assets: assetTotal,
    liabilities: liabilityTotal,
    net: assetTotal - liabilityTotal,
    count: active.length,
  }
}

/**
 * 대분류별 그룹. 자산 그룹이 먼저(카테고리에 정해진 순서, 없는 이름은 뒤에),
 * 부채 그룹이 마지막이다. 그룹 안은 금액이 큰 순서(같으면 이름순).
 */
export function groupAssets(assets: readonly Asset[], categories?: CategoryMap): AssetGroup[] {
  const order = categories ? Object.keys(categories) : []
  const byCategory = new Map<string, Asset[]>()
  for (const asset of activeAssets(assets)) {
    const list = byCategory.get(asset.category1)
    if (list) list.push(asset)
    else byCategory.set(asset.category1, [asset])
  }

  const groups: AssetGroup[] = [...byCategory.entries()].map(([category1, items]) => ({
    category1,
    isLiability: isLiabilityCategory(category1, categories),
    total: items.reduce((sum, a) => sum + absBalance(a), 0),
    items: [...items].sort(
      (a, b) => absBalance(b) - absBalance(a) || a.name.localeCompare(b.name, 'ko')
    ),
  }))

  const rank = (name: string) => {
    const index = order.indexOf(name)
    return index === -1 ? order.length : index
  }
  return groups.sort(
    (a, b) =>
      Number(a.isLiability) - Number(b.isLiability) ||
      rank(a.category1) - rank(b.category1) ||
      a.category1.localeCompare(b.category1, 'ko')
  )
}
