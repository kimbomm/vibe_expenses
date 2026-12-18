import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { getTransactionsByLedgerAndMonth } from '../../../entities/transaction/api/transactionApi'
import { useTransactionStore } from '../../../entities/transaction/model/store'
import { decryptTransactions } from '../../../entities/transaction/lib/transactionCrypto'
import type { Transaction } from '../../../entities/transaction/model/types'
import {
  EMPTY_TRANSACTION_FILTER,
  countActiveSheetFilters,
  filterTransactions,
  sumTransactions,
  type TransactionFilter,
  type TransactionTotals,
} from '../lib/filterTransactions'
import {
  resolveSearchMonthKeys,
  validateCustomPeriod,
  type SearchPeriod,
  type SearchPeriodKind,
} from '../lib/searchPeriod'

export type SearchStatus = 'idle' | 'loading' | 'ready' | 'error'

/** 이미 읽은 달을 다시 읽지 않는 시간. 내 수정·삭제는 invalidate로 그 달만 다시 읽는다 */
export const SEARCH_MONTH_CACHE_TTL_MS = 5 * 60 * 1000

/** 검색이 읽은 달의 복호화된 거래. 세션 동안만 메모리에 둔다(저장소·로그·분석으로 보내지 않는다) */
const monthCache = new Map<string, { at: number; rev: number; items: Transaction[] }>()

function cacheKey(ledgerId: string, monthKey: string) {
  return `${ledgerId}_${monthKey}`
}

/**
 * 검색 화면 밖(내역·홈·상세 드로어)에서 거래를 추가·수정·삭제·가져온 뒤 부른다.
 * 검색 화면이 닫혀 있을 때는 훅의 invalidateMonths를 쓸 수 없어, 다음에 검색을 열 때 서버에서 다시 읽도록 캐시를 비운다
 */
export function invalidateSearchMonthCache() {
  monthCache.clear()
}

/** 읽어 둔 달을 그대로 써도 되는지: TTL 안이고, 읽은 뒤 거래 쓰기가 없었어야 한다 */
export function isSearchMonthFresh(
  entry: { at: number; rev: number } | undefined,
  writeRevision: number,
  now: number
): boolean {
  return !!entry && entry.rev === writeRevision && now - entry.at < SEARCH_MONTH_CACHE_TTL_MS
}

export interface TransactionSearch {
  /** 검색어와 필터 조건 */
  filter: TransactionFilter
  /** 검색어만 바꾼다. 입력 중에는 서버 요청이 없다(이미 읽은 거래를 거른다) */
  setQuery: (query: string) => void
  /** 필터 시트의 종류·카테고리·결제수단 */
  setSheetFilter: (patch: Partial<Omit<TransactionFilter, 'query' | 'createdBy'>>) => void
  /** 검색어는 두고 시트 필터만 지운다 */
  clearSheetFilters: () => void
  /** 검색어와 시트 필터를 모두 지운다(기간은 그대로) */
  clearAll: () => void
  activeFilterCount: number
  period: SearchPeriod
  /** 기간 칩. 바뀔 때만 서버 조회가 일어난다 */
  setPeriodKind: (kind: SearchPeriodKind) => void
  setCustomRange: (startMonth: string, endMonth: string) => void
  /** 직접 선택이 올바르지 않을 때의 안내 문구 */
  periodError: string | null
  status: SearchStatus
  /** 조건에 맞는 거래(날짜 내림차순) */
  results: Transaction[]
  /** 조건에 맞는 거래의 건수와 수입·지출 합계 */
  totals: TransactionTotals
  /** 조회 대상 달 */
  monthKeys: string[]
  /** 가장 최근 조회에서 서버에서 실제로 읽은 달 수(캐시에서 쓴 달은 세지 않는다) */
  monthsRead: number
  /** 같은 조건으로 다시 조회한다(캐시를 건너뜀) */
  retry: () => void
  /** 수정·삭제·복사 뒤에 그 달들만 다시 읽도록 캐시를 비운다 */
  invalidateMonths: (monthKeys: string[]) => void
}

/**
 * 거래 검색(현재 가계부 한 곳만). 기간(최근 3개월·12개월·직접 선택)을 바꿀 때만 월 단위로 조회하고,
 * 검색어·필터는 읽어 온 거래를 클라이언트에서 거른다.
 * 읽기: 기간의 월 수만큼(최근 3개월 = 3개월, 최근 12개월 = 12개월, 직접 선택 최대 24개월). 이미 읽은 달은 5분간 다시 읽지 않아
 * 3개월 → 12개월로 늘릴 때는 새로 늘어난 9개월만 읽는다. 읽은 거래는 스토어에 넣지 않아 내역·홈 캐시를 바꾸지 않는다.
 */
export function useTransactionSearch(ledgerId: string | undefined): TransactionSearch {
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )
  // 거래 쓰기가 일어날 때마다 바뀐다. 읽어 둔 달이 그 뒤에 바뀌었을 수 있으므로 캐시를 쓰지 않는다
  const writeRevision = useTransactionStore((state) => state.writeRevision)
  const [filter, setFilter] = useState<TransactionFilter>(EMPTY_TRANSACTION_FILTER)
  const [period, setPeriod] = useState<SearchPeriod>({ kind: 'recent3' })
  const [loaded, setLoaded] = useState<{ base: string; items: Transaction[]; read: number } | null>(
    null
  )
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const forceRef = useRef(false)

  // 가계부가 바뀌면 검색어·필터·기간을 처음으로 돌린다
  const [prevLedgerId, setPrevLedgerId] = useState(ledgerId)
  if (prevLedgerId !== ledgerId) {
    setPrevLedgerId(ledgerId)
    setFilter(EMPTY_TRANSACTION_FILTER)
    setPeriod({ kind: 'recent3' })
    setLoaded(null)
    setFailedKey(null)
  }

  const periodError =
    period.kind === 'custom' ? validateCustomPeriod(period.startMonth, period.endMonth) : null
  // 기간이 바뀔 때만 새로 계산한다(달이 바뀌는 순간의 변화는 화면을 다시 열 때 반영)
  const monthKeys = useMemo(() => resolveSearchMonthKeys(period), [period])
  const baseKey =
    ledgerId && encryptionKey && monthKeys.length > 0 ? `${ledgerId}|${monthKeys.join(',')}` : null
  const requestKey = baseKey ? `${baseKey}|${tick}|${writeRevision}` : null

  useEffect(() => {
    if (!ledgerId || !encryptionKey || !requestKey) return
    let cancelled = false
    const force = forceRef.current
    forceRef.current = false
    const now = Date.now()
    const missing = monthKeys.filter((m) => {
      const entry = monthCache.get(cacheKey(ledgerId, m))
      return force || !isSearchMonthFresh(entry, writeRevision, now)
    })

    const run = async () => {
      // 월 하나라도 실패하면 결과를 비워 두지 않고 오류로 알린다(일부만 보여 주면 누락을 모른다)
      const fetched = await Promise.all(
        missing.map(async (monthKey) => {
          const [year, month] = monthKey.split('-').map(Number)
          const raw = await getTransactionsByLedgerAndMonth(ledgerId, year, month)
          return { monthKey, items: await decryptTransactions(raw, encryptionKey) }
        })
      )
      for (const { monthKey, items } of fetched) {
        monthCache.set(cacheKey(ledgerId, monthKey), { at: Date.now(), rev: writeRevision, items })
      }
      return monthKeys.flatMap((m) => monthCache.get(cacheKey(ledgerId, m))?.items ?? [])
    }

    run().then(
      (items) => {
        if (cancelled) return
        setFailedKey(null)
        setLoaded({ base: baseKey!, items, read: missing.length })
      },
      () => {
        if (cancelled) return
        setFailedKey(requestKey)
      }
    )
    return () => {
      cancelled = true
    }
  }, [ledgerId, encryptionKey, baseKey, requestKey, monthKeys, writeRevision])

  // 같은 기간을 다시 읽는 동안(수정·삭제 뒤)에는 이전 결과를 그대로 보여 준다
  const loadedNow = loaded && loaded.base === baseKey ? loaded : null
  const loadedItems = loadedNow ? loadedNow.items : null
  let status: SearchStatus = 'idle'
  if (requestKey) {
    if (failedKey === requestKey) status = 'error'
    else status = loadedItems ? 'ready' : 'loading'
  }

  const results = useMemo(
    () => (loadedItems ? filterTransactions(loadedItems, filter) : []),
    [loadedItems, filter]
  )
  const totals = useMemo(() => sumTransactions(results), [results])

  const setQuery = useCallback((query: string) => setFilter((f) => ({ ...f, query })), [])
  const setSheetFilter = useCallback<TransactionSearch['setSheetFilter']>(
    (patch) => setFilter((f) => ({ ...f, ...patch })),
    []
  )
  const clearSheetFilters = useCallback(
    () =>
      setFilter((f) => ({
        ...EMPTY_TRANSACTION_FILTER,
        query: f.query,
      })),
    []
  )
  const clearAll = useCallback(() => setFilter(EMPTY_TRANSACTION_FILTER), [])
  const setPeriodKind = useCallback((kind: SearchPeriodKind) => {
    setPeriod((p) => {
      if (kind === p.kind) return p
      if (kind !== 'custom') return { kind }
      return p.startMonth && p.endMonth ? { ...p, kind } : defaultCustomPeriod()
    })
  }, [])
  const setCustomRange = useCallback((startMonth: string, endMonth: string) => {
    setPeriod({ kind: 'custom', startMonth, endMonth })
  }, [])
  const retry = useCallback(() => {
    forceRef.current = true
    setFailedKey(null)
    setTick((n) => n + 1)
  }, [])
  const invalidateMonths = useCallback(
    (keys: string[]) => {
      if (!ledgerId) return
      for (const key of keys) monthCache.delete(cacheKey(ledgerId, key))
      setTick((n) => n + 1)
    },
    [ledgerId]
  )

  return {
    filter,
    setQuery,
    setSheetFilter,
    clearSheetFilters,
    clearAll,
    activeFilterCount: countActiveSheetFilters(filter),
    period,
    setPeriodKind,
    setCustomRange,
    periodError,
    status,
    results,
    totals,
    monthKeys,
    monthsRead: loadedNow ? loadedNow.read : 0,
    retry,
    invalidateMonths,
  }
}

/** 직접 선택을 처음 열 때의 기본값: 최근 3개월 */
function defaultCustomPeriod(): SearchPeriod {
  const keys = resolveSearchMonthKeys({ kind: 'recent3' })
  return { kind: 'custom', startMonth: keys[0], endMonth: keys[keys.length - 1] }
}
