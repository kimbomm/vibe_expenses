import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTransactionStore } from '../../../entities/transaction/model/store'
import { useAssetStore } from '../../../entities/asset/model/store'
import { useCategoryStore } from '../../../entities/category/model/store'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import type { Asset } from '../../../entities/asset/model/types'
import type { Transaction } from '../../../entities/transaction/model/types'
import {
  filterByMonth,
  recentTransactions,
  summarizeMonth,
  summarizeNetWorth,
  toMonthKey,
  topExpenseCategories,
  type MonthRef,
  type MonthSummary,
  type NetWorthSummary,
  type TopCategory,
} from './dashboardSummary'

/** 같은 조회가 이미 진행 중이면(StrictMode 이중 실행 등) 끝날 때까지 기다린다 */
function waitUntilIdle(
  store: {
    getState: () => { loading: Record<string, boolean> }
    subscribe: (listener: (state: { loading: Record<string, boolean> }) => void) => () => void
  },
  loadingKey: string
): Promise<void> {
  if (!store.getState().loading[loadingKey]) return Promise.resolve()
  return new Promise((resolve) => {
    const unsubscribe = store.subscribe((state) => {
      if (!state.loading[loadingKey]) {
        unsubscribe()
        resolve()
      }
    })
  })
}

const EMPTY_TRANSACTIONS: Transaction[] = []
const EMPTY_ASSETS: Asset[] = []

export type HomeLoadStatus = 'loading' | 'ready' | 'error'

export interface HomeDashboard {
  /** 거래(요약·많이 쓴 곳·최근 거래) 불러오기 상태 */
  status: HomeLoadStatus
  /** 순자산 불러오기 상태 */
  assetStatus: HomeLoadStatus
  summary: MonthSummary
  topCategories: TopCategory[]
  recent: Transaction[]
  /** 이 달 거래 건수 */
  count: number
  netWorth: NetWorthSummary
  /** 거래·자산 중 실패한 것을 다시 불러온다 */
  retry: () => void
}

/**
 * 홈(대시보드) 데이터. 거래는 선택한 월 한 달만 읽고, 순자산용 자산은 이미 불러온 적이 있으면
 * 다시 읽지 않는다(assetStore.lastFetched). 월 목록 스캔 같은 추가 조회는 하지 않는다.
 * 읽기 수: 진입 시 거래 1개월 + (자산 캐시가 없으면) 자산 컬렉션 1회.
 */
export function useHomeDashboard(ledgerId: string | undefined, month: MonthRef): HomeDashboard {
  const encryptionKey = useLedgerStore((s) =>
    ledgerId ? s.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )
  const allTransactions = useTransactionStore((s) =>
    ledgerId ? (s.transactions[ledgerId] ?? EMPTY_TRANSACTIONS) : EMPTY_TRANSACTIONS
  )
  const fetchTransactionsByMonth = useTransactionStore((s) => s.fetchTransactionsByMonth)
  const assets = useAssetStore((s) =>
    ledgerId ? (s.assets[ledgerId] ?? EMPTY_ASSETS) : EMPTY_ASSETS
  )
  const assetsFetchedAt = useAssetStore((s) => (ledgerId ? s.lastFetched[ledgerId] : undefined))
  const fetchAssets = useAssetStore((s) => s.fetchAssets)
  const assetCategories = useCategoryStore((s) =>
    ledgerId ? s.categories[ledgerId]?.asset : undefined
  )

  // 결과는 "어느 달을 요청했는가"와 함께 저장한다. 달이 바뀌면 이전 결과는 자동으로 무효가 된다
  const monthKey = ledgerId ? `${ledgerId}/${toMonthKey(month)}` : ''
  const [txResult, setTxResult] = useState<{ key: string; ok: boolean } | null>(null)
  const [assetResult, setAssetResult] = useState<{ key: string; ok: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [assetAttempt, setAssetAttempt] = useState(0)

  useEffect(() => {
    if (!ledgerId || !encryptionKey) return
    let cancelled = false
    const loadingKey = `${ledgerId}_${month.year}-${month.month}`
    fetchTransactionsByMonth(ledgerId, month.year, month.month)
      .then(() => waitUntilIdle(useTransactionStore, loadingKey))
      .then(() => {
        if (cancelled) return
        // 스토어는 실패해도 throw하지 않고 error에 넣는다. 시작할 때 null로 비우므로 남아 있으면 실패
        setTxResult({ key: monthKey, ok: useTransactionStore.getState().error === null })
      })
    return () => {
      cancelled = true
    }
  }, [
    ledgerId,
    encryptionKey,
    month.year,
    month.month,
    monthKey,
    fetchTransactionsByMonth,
    attempt,
  ])

  const assetsCached = assetsFetchedAt !== undefined
  useEffect(() => {
    if (!ledgerId || !encryptionKey || assetsCached) return
    let cancelled = false
    fetchAssets(ledgerId)
      .then(() => waitUntilIdle(useAssetStore, `assets_${ledgerId}`))
      .then(() => {
        if (cancelled) return
        setAssetResult({
          key: ledgerId,
          ok: useAssetStore.getState().lastFetched[ledgerId] !== undefined,
        })
      })
    return () => {
      cancelled = true
    }
  }, [ledgerId, encryptionKey, assetsCached, fetchAssets, assetAttempt])

  const monthTransactions = useMemo(
    () => filterByMonth(allTransactions, month),
    [allTransactions, month]
  )
  const summary = useMemo(() => summarizeMonth(monthTransactions), [monthTransactions])
  const topCategories = useMemo(
    () => topExpenseCategories(monthTransactions, 3),
    [monthTransactions]
  )
  const recent = useMemo(() => recentTransactions(monthTransactions, 4), [monthTransactions])
  const netWorth = useMemo(
    () => summarizeNetWorth(assets, assetCategories),
    [assets, assetCategories]
  )

  const status: HomeLoadStatus =
    txResult === null || txResult.key !== monthKey ? 'loading' : txResult.ok ? 'ready' : 'error'
  const assetStatus: HomeLoadStatus = assetsCached
    ? 'ready'
    : assetResult !== null && assetResult.key === ledgerId && !assetResult.ok
      ? 'error'
      : 'loading'

  const retry = useCallback(() => {
    setTxResult(null)
    setAttempt((n) => n + 1)
    setAssetResult(null)
    setAssetAttempt((n) => n + 1)
  }, [])

  return {
    status,
    assetStatus,
    summary,
    topCategories,
    recent,
    count: monthTransactions.length,
    netWorth,
    retry,
  }
}
