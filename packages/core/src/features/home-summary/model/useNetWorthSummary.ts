import { useEffect, useMemo } from 'react'
import { useAssetStore } from '../../../entities/asset/model/store'
import type { Asset } from '../../../entities/asset/model/types'
import { useCategoryStore } from '../../../entities/category/model/store'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { isLiabilityCategory } from '../../../lib/utils/asset'

const EMPTY: Asset[] = []

export interface NetWorthSummary {
  /** 자산을 아직 받지 못했으면 false */
  loaded: boolean
  assets: number
  liabilities: number
  net: number
  count: number
}

/**
 * 홈 하단의 순자산 한 줄. 자산은 가계부당 한 번만 조회하고(이미 받았으면 캐시를 쓴다)
 * 활성 자산만 센다. 부채 판별은 자산 화면과 같다.
 * 읽기: 이번 세션에 자산 화면을 열었다면 0, 아니면 자산 문서 수만큼 1회.
 */
export function useNetWorthSummary(ledgerId: string | undefined): NetWorthSummary {
  const assetList = useAssetStore((state) => (ledgerId ? state.assets[ledgerId] : undefined))
  const fetchAssets = useAssetStore((state) => state.fetchAssets)
  const fetchedAt = useAssetStore((state) => (ledgerId ? state.lastFetched[ledgerId] : undefined))
  const assetCategories = useCategoryStore((state) =>
    ledgerId ? state.categories[ledgerId]?.asset : undefined
  )
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )

  useEffect(() => {
    if (!ledgerId || !encryptionKey || fetchedAt) return
    fetchAssets(ledgerId)
  }, [ledgerId, encryptionKey, fetchedAt, fetchAssets])

  return useMemo(() => {
    const active = (assetList ?? EMPTY).filter((a) => a.isActive)
    const liabilities = active
      .filter((a) => isLiabilityCategory(a.category1, assetCategories))
      .reduce((sum, a) => sum + Math.abs(a.balance), 0)
    const assets = active
      .filter((a) => !isLiabilityCategory(a.category1, assetCategories))
      .reduce((sum, a) => sum + Math.abs(a.balance), 0)
    return {
      loaded: !!fetchedAt,
      assets,
      liabilities,
      net: assets - liabilities,
      count: active.length,
    }
  }, [assetList, assetCategories, fetchedAt])
}
