import { useCallback, useEffect, useMemo } from 'react'
import { ASSET_CACHE_TTL_MS, useAssetStore } from '../entities/asset/model/store'
import type { Asset } from '../entities/asset/model/types'
import { useCategoryStore } from '../entities/category/model/store'
import { useLedgerStore } from '../entities/ledger/model/store'
import {
  groupAssets,
  summarizeAssets,
  type AssetGroup,
  type AssetSummary,
} from '../entities/asset/lib/assetGroups'

const EMPTY: Asset[] = []

export type AssetListStatus = 'loading' | 'ready' | 'error'

export interface UseAssetList {
  status: AssetListStatus
  /** 스토어의 모든 자산(비활성 포함). 상세에서 id로 찾을 때 쓴다 */
  assets: Asset[]
  /** 활성 자산만의 그룹·요약. 요약은 홈 순자산과 같은 함수로 계산한다 */
  groups: AssetGroup[]
  summary: AssetSummary
  /** 자산 대분류 → 소분류(부채 판별에 쓴다) */
  assetCategories: Record<string, string[]> | undefined
  retry: () => void
}

/**
 * 자산 화면(목록·상세)의 데이터. 자산 문서는 가계부당 한 번 읽고 캐시한다.
 * 읽기: 처음 열 때(또는 캐시가 10분 지났을 때) 자산 문서 수만큼 1회, 그 안에 재진입하면 0.
 * 저장·삭제는 store가 캐시를 바로 갱신하므로 홈 순자산도 따로 읽지 않고 맞는다.
 */
export function useAssetList(ledgerId: string | undefined): UseAssetList {
  const storeAssets = useAssetStore((state) => (ledgerId ? state.assets[ledgerId] : undefined))
  const fetchedAt = useAssetStore((state) => (ledgerId ? state.lastFetched[ledgerId] : undefined))
  const fetching = useAssetStore((state) =>
    ledgerId ? !!state.loading[`assets_${ledgerId}`] : false
  )
  const hasError = useAssetStore((state) => state.error !== null)
  const fetchAssets = useAssetStore((state) => state.fetchAssets)
  const assetCategories = useCategoryStore((state) =>
    ledgerId ? state.categories[ledgerId]?.asset : undefined
  )
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )

  useEffect(() => {
    if (!ledgerId || !encryptionKey) return
    const last = useAssetStore.getState().lastFetched[ledgerId]
    if (last && Date.now() - last < ASSET_CACHE_TTL_MS) return
    void fetchAssets(ledgerId)
  }, [ledgerId, encryptionKey, fetchAssets])

  const retry = useCallback(() => {
    if (ledgerId) void fetchAssets(ledgerId)
  }, [ledgerId, fetchAssets])

  const assets = storeAssets ?? EMPTY
  const groups = useMemo(() => groupAssets(assets, assetCategories), [assets, assetCategories])
  const summary = useMemo(() => summarizeAssets(assets, assetCategories), [assets, assetCategories])

  const status: AssetListStatus = fetchedAt ? 'ready' : !fetching && hasError ? 'error' : 'loading'

  return { status, assets, groups, summary, assetCategories, retry }
}
