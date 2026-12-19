import type { Asset } from '../model/types'
import { isLiabilityCategory } from '../../../lib/utils/asset'
import type { CategoryMap } from '../../../types'
import { amountForSort, isReadableAmount } from '../../../lib/utils/amount'

export interface AssetSummary {
  /** 활성 자산 중 부채가 아닌 것의 합 */
  assets: number
  /** 활성 부채의 합(양수) */
  liabilities: number
  /** assets - liabilities */
  net: number
  /** 활성 자산·부채 개수(잔액을 읽을 수 없는 것 포함) */
  count: number
  /**
   * 잔액을 읽을 수 없어(복호화 실패) 합계에서 뺀 활성 자산 수.
   * 0보다 크면 assets·liabilities·net이 불완전하다. 0으로 더하지 않는다
   */
  unreadableCount: number
}

export interface AssetGroup {
  category1: string
  isLiability: boolean
  /**
   * 그룹 안 금액(절댓값)의 합. 잔액을 읽을 수 없는 자산은 빠진다.
   * 그룹의 모든 자산을 읽을 수 없으면 NaN(0원으로 보이지 않고 "금액을 읽을 수 없어요"로 표시된다)
   */
  total: number
  /** 그룹 안에서 잔액을 읽을 수 없는 자산 수 */
  unreadableCount: number
  items: Asset[]
}

/**
 * 화면과 순자산에 반영하는 자산. 비활성화 기능은 없지만 옛 데이터에 비활성 자산이 남아 있을 수 있어,
 * 홈 순자산과 같게 목록·합계에서 제외한다
 */
export function activeAssets(assets: readonly Asset[]): Asset[] {
  return assets.filter((a) => a.isActive)
}

/** 합계에 넣을 절댓값. 잔액을 읽을 수 없으면 NaN(0으로 바꾸지 않는다) */
function absBalance(asset: Asset): number {
  return isReadableAmount(asset.balance) ? Math.abs(asset.balance) : NaN
}

function sumReadable(items: readonly Asset[]): number {
  let total = 0
  for (const asset of items) {
    const value = absBalance(asset)
    if (!Number.isNaN(value)) total += value
  }
  return total
}

function countUnreadable(items: readonly Asset[]): number {
  return items.filter((a) => !isReadableAmount(a.balance)).length
}

/** 큰 값 먼저. -Infinity(읽을 수 없음)끼리는 같다고 본다(Infinity - Infinity는 NaN이라 직접 비교) */
function compareDesc(a: number, b: number): number {
  return a === b ? 0 : a < b ? 1 : -1
}

/** 순자산 요약. 홈(useNetWorthSummary)과 자산 화면이 같은 함수를 쓴다 */
export function summarizeAssets(assets: readonly Asset[], categories?: CategoryMap): AssetSummary {
  const active = activeAssets(assets)
  const liabilities = active.filter((a) => isLiabilityCategory(a.category1, categories))
  const others = active.filter((a) => !isLiabilityCategory(a.category1, categories))
  const assetTotal = sumReadable(others)
  const liabilityTotal = sumReadable(liabilities)
  return {
    assets: assetTotal,
    liabilities: liabilityTotal,
    net: assetTotal - liabilityTotal,
    count: active.length,
    unreadableCount: countUnreadable(active),
  }
}

/**
 * 대분류별 그룹. 자산 그룹이 먼저(카테고리에 정해진 순서, 없는 이름은 뒤에),
 * 부채 그룹이 마지막이다. 그룹 안은 금액이 큰 순서(같으면 이름순), 잔액을 읽을 수 없는 자산은 맨 뒤.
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
    total: countUnreadable(items) === items.length ? NaN : sumReadable(items),
    unreadableCount: countUnreadable(items),
    items: [...items].sort(
      (a, b) =>
        compareDesc(amountForSort(absBalance(a)), amountForSort(absBalance(b))) ||
        a.name.localeCompare(b.name, 'ko')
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
