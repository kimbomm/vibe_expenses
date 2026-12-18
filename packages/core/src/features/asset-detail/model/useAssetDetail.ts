import { useCallback, useEffect, useMemo } from 'react'
import { ASSET_CACHE_TTL_MS, useAssetStore } from '../../../entities/asset/model/store'
import type { AssetLog } from '../../../entities/asset/model/types'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { isLiabilityCategory } from '../../../lib/utils/asset'
import { useAssetList } from '../../../hooks/useAssetList'
import {
  assetDisplayName,
  buildAssetHistory,
  readableAssetText,
  type AssetHistoryItem,
} from '../../../entities/asset/lib/assetHistory'

const EMPTY_LOGS: AssetLog[] = []

export type AssetDetailStatus = 'loading' | 'error' | 'notFound' | 'ready'

/**
 * 자산 상세의 데이터. 자산은 목록과 같은 캐시를 쓰고, 변동 내역(로그)은 상세를 열 때 가계부당 한 번 읽는다
 * (이미 받았으면 0). 로그는 가계부 단위로만 조회할 수 있어 읽기 수는 로그 문서 수만큼이다.
 * 변동 내역은 복호화되지 못한 값(암호문)을 걸러서 돌려준다.
 */
export function useAssetDetail(ledgerId: string | undefined, assetId: string | undefined) {
  const list = useAssetList(ledgerId)
  const logs = useAssetStore((state) => (ledgerId ? state.assetLogs[ledgerId] : undefined))
  const logsFetchedAt = useAssetStore((state) =>
    ledgerId ? state.logsFetched[ledgerId] : undefined
  )
  const logsLoading = useAssetStore((state) =>
    ledgerId ? !!state.loading[`logs_${ledgerId}`] : false
  )
  const hasError = useAssetStore((state) => state.error !== null)
  const fetchAssetLogs = useAssetStore((state) => state.fetchAssetLogs)
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )

  useEffect(() => {
    if (!ledgerId || !encryptionKey) return
    const last = useAssetStore.getState().logsFetched[ledgerId]
    if (last && Date.now() - last < ASSET_CACHE_TTL_MS) return
    void fetchAssetLogs(ledgerId)
  }, [ledgerId, encryptionKey, fetchAssetLogs])

  const retryLogs = useCallback(() => {
    if (ledgerId) void fetchAssetLogs(ledgerId)
  }, [ledgerId, fetchAssetLogs])

  // 비활성 자산은 없는 것으로 본다(목록·순자산과 같은 기준)
  const asset = useMemo(
    () => (assetId ? list.assets.find((a) => a.id === assetId && a.isActive) : undefined),
    [list.assets, assetId]
  )
  const history: AssetHistoryItem[] = useMemo(
    () => (assetId ? buildAssetHistory(logs ?? EMPTY_LOGS, assetId) : []),
    [logs, assetId]
  )

  const status: AssetDetailStatus =
    list.status === 'ready' ? (asset ? 'ready' : 'notFound') : list.status
  const historyStatus: 'loading' | 'error' | 'ready' = logsFetchedAt
    ? 'ready'
    : !logsLoading && hasError
      ? 'error'
      : 'loading'

  return {
    status,
    asset,
    /** 복호화되지 못한 이름이 화면에 나가지 않도록 거른 이름. 읽을 수 없으면 안내 문구 */
    displayName: asset ? assetDisplayName(asset.name) : '',
    /** 이름을 읽을 수 있는지(삭제 확인 문구 등에서 이름을 넣을지 정한다) */
    nameReadable: asset ? readableAssetText(asset.name) !== '' : false,
    displayMemo: asset ? readableAssetText(asset.memo) : '',
    isLiability: asset ? isLiabilityCategory(asset.category1, list.assetCategories) : false,
    history,
    historyStatus,
    retry: list.retry,
    retryHistory: retryLogs,
  }
}
