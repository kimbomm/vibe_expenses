import { useCallback, useEffect, useRef, useState } from 'react'
import { useLedgerStore } from '../../ledger/model/store'
import { useTransactionStore } from './store'
import type { Transaction } from './types'

export type MonthStatus = 'loading' | 'ready' | 'error'

const EMPTY: Transaction[] = []

/** 이미 조회한 달을 다시 읽지 않는 시간. 내 저장·수정·삭제는 스토어 캐시에 바로 반영되므로 다른 기기 변경만 이 시간만큼 늦게 보인다 */
export const MONTH_CACHE_TTL_MS = 5 * 60 * 1000

export interface FetchedMonth {
  at: number
  /** 조회 직후 스토어의 lastFetched */
  storeStamp: number | undefined
  /** 조회 결과에 거래가 있었는지. 빈 달은 다른 조회가 캐시를 바꿔도 잃을 것이 없다 */
  hadData: boolean
}

/** 조회 시각과 그때의 스토어 상태. 다른 달·여러 달 조회가 캐시를 바꿨다면 그 달 거래가 남아 있는지 다시 확인한다 */
const fetchedMonths = new Map<string, FetchedMonth>()

function hasMonthData(ledgerTransactions: readonly Transaction[], year: number, month: number) {
  return ledgerTransactions.some(
    (t) => t.date.getFullYear() === year && t.date.getMonth() === month - 1
  )
}

/**
 * 이 달을 다시 읽지 않아도 되는지. TTL 안이고, 조회한 뒤 다른 조회가 스토어를 바꿨다면
 * (여러 달·전체 조회는 캐시를 통째로 바꾼다) 그 달 거래가 아직 스토어에 있어야 한다.
 * 거래가 없던 달은 바뀌어도 잃을 것이 없으므로 항상 유효하다.
 */
export function isMonthCached(
  entry: FetchedMonth | undefined,
  current: {
    now: number
    storeStamp: number | undefined
    ledgerTransactions: readonly Transaction[]
    year: number
    month: number
  }
): boolean {
  if (!entry) return false
  if (current.now - entry.at >= MONTH_CACHE_TTL_MS) return false
  return (
    !entry.hadData ||
    entry.storeStamp === current.storeStamp ||
    hasMonthData(current.ledgerTransactions, current.year, current.month)
  )
}

/**
 * 한 달을 캐시를 거쳐 조회한다(훅 밖에서 여러 달을 미리 읽을 때). 5분 안에 이미 조회한 달은 읽지 않는다.
 * `useMonthTransactions`와 같은 캐시를 쓰므로 홈·내역에서 읽은 달은 다시 읽지 않는다. 실패하면 true.
 * month는 'YYYY-MM'. 읽기: 캐시에 없을 때만 거래 월 1개
 */
export async function loadMonthCached(ledgerId: string, month: string): Promise<boolean> {
  const [year, monthNum] = month.split('-').map(Number)
  const requestKey = `${ledgerId}_${month}`
  const storeNow = useTransactionStore.getState()
  const cached = isMonthCached(fetchedMonths.get(requestKey), {
    now: Date.now(),
    storeStamp: storeNow.lastFetched[ledgerId],
    ledgerTransactions: storeNow.transactions[ledgerId] ?? EMPTY,
    year,
    month: monthNum,
  })
  if (cached) return false
  // 성공 여부는 이 조회의 반환값으로 판단한다. 스토어의 공유 error는 다른 달 조회가 지워 실패를 놓칠 수 있다
  const ok = (await storeNow.fetchTransactionsByMonth(ledgerId, year, monthNum)) === true
  if (!ok) return true
  const state = useTransactionStore.getState()
  fetchedMonths.set(requestKey, {
    at: Date.now(),
    storeStamp: state.lastFetched[ledgerId],
    hadData: hasMonthData(state.transactions[ledgerId] ?? EMPTY, year, monthNum),
  })
  return false
}

export interface MonthTransactions {
  status: MonthStatus
  /** 스토어에 있는 이 가계부의 거래 전체(다른 달이 섞일 수 있다). 달로 거르는 것은 호출하는 쪽 몫 */
  transactions: Transaction[]
  /** 월 조회를 다시 시도한다(캐시를 건너뜀) */
  retry: () => void
}

/**
 * 한 달 거래를 조회하고 캐시한다(월 단위, 진입 시 1회). month는 'YYYY-MM'.
 * 암호화 키가 준비되기 전에는 조회하지 않고 loading으로 둔다.
 * 읽기: 거래 월 1개. 월을 바꿀 때만 새 달을 조회하고, 5분 안에 이미 조회한 달은 다시 읽지 않는다.
 * 거래가 없는 달도 같은 캐시를 쓴다(다른 달을 거쳐 돌아와도 다시 읽지 않는다).
 */
export function useMonthTransactions(
  ledgerId: string | undefined,
  month: string
): MonthTransactions {
  const [year, monthNum] = month.split('-').map(Number)
  const transactions = useTransactionStore((state) =>
    ledgerId ? (state.transactions[ledgerId] ?? EMPTY) : EMPTY
  )
  const fetchTransactionsByMonth = useTransactionStore((state) => state.fetchTransactionsByMonth)
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )
  const loadingKey = ledgerId ? `${ledgerId}_${year}-${monthNum}` : ''
  const storeLoading = useTransactionStore((state) => !!state.loading[loadingKey])
  const storeError = useTransactionStore((state) => state.error)

  const requestKey = ledgerId && encryptionKey ? `${ledgerId}_${month}` : null
  // 조회가 끝난 요청 키. 키가 달라지면 다시 loading이 된다
  const [done, setDone] = useState<{ key: string; failed: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  // 다시 시도 버튼을 누르면 캐시를 건너뛴다
  const lastAttempt = useRef(0)

  useEffect(() => {
    if (!ledgerId || !requestKey) return
    let cancelled = false
    const entry = fetchedMonths.get(requestKey)
    const storeNow = useTransactionStore.getState()
    const cached =
      attempt === lastAttempt.current &&
      isMonthCached(entry, {
        now: Date.now(),
        storeStamp: storeNow.lastFetched[ledgerId],
        ledgerTransactions: storeNow.transactions[ledgerId] ?? EMPTY,
        year,
        month: monthNum,
      })
    lastAttempt.current = attempt
    if (cached) {
      // 효과 안에서 동기 setState를 피하려고 마이크로태스크로 미룬다
      void Promise.resolve().then(() => {
        if (!cancelled) setDone({ key: requestKey, failed: false })
      })
      return () => {
        cancelled = true
      }
    }
    fetchTransactionsByMonth(ledgerId, year, monthNum).then(() => {
      if (cancelled) return
      // 스토어는 실패를 던지지 않고 error에 남긴다
      const state = useTransactionStore.getState()
      const failed = !!state.error
      if (!failed) {
        fetchedMonths.set(requestKey, {
          at: Date.now(),
          storeStamp: state.lastFetched[ledgerId],
          hadData: hasMonthData(state.transactions[ledgerId] ?? EMPTY, year, monthNum),
        })
      }
      setDone({ key: requestKey, failed })
    })
    return () => {
      cancelled = true
    }
  }, [ledgerId, requestKey, year, monthNum, attempt, fetchTransactionsByMonth])

  const retry = useCallback(() => {
    setDone(null)
    setAttempt((n) => n + 1)
  }, [])

  let status: MonthStatus = 'loading'
  if (done && done.key === requestKey && !storeLoading) {
    status = done.failed && storeError ? 'error' : 'ready'
  }

  return { status, transactions, retry }
}
