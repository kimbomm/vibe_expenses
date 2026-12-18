import { useCallback, useEffect, useRef, useState } from 'react'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import type { Transaction } from '@vibe/core/types'

export type MonthStatus = 'loading' | 'ready' | 'error'

const EMPTY: Transaction[] = []

/** 이미 조회한 달을 다시 읽지 않는 시간. 내 저장·수정·삭제는 스토어 캐시에 바로 반영되므로 다른 기기 변경만 이만큼 늦게 보인다 */
export const MONTH_CACHE_TTL_MS = 5 * 60 * 1000
const fetchedMonths = new Map<string, { at: number; storeStamp: number | undefined }>()

/**
 * PC 내역 화면용: 선택한 달 한 개만 조회한다(월 단위). 달을 바꿀 때만 그 달을 읽고,
 * 5분 안에 이미 조회한 달은 다시 읽지 않는다. 암호화 키가 준비되기 전에는 조회하지 않는다.
 * 같은 규칙이 core에 생기면(홈 요약의 캐시와 같은 방식) 그쪽으로 합친다.
 */
export function useMonthTransactions(
  ledgerId: string | undefined,
  year: number,
  monthIndex: number
) {
  const monthNum = monthIndex + 1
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

  const requestKey = ledgerId && encryptionKey ? `${ledgerId}_${year}-${monthNum}` : null
  const [done, setDone] = useState<{ key: string; failed: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  // 다시 시도 버튼을 누르면 캐시를 건너뛴다
  const lastAttempt = useRef(0)

  useEffect(() => {
    if (!ledgerId || !requestKey) return
    let cancelled = false
    const entry = fetchedMonths.get(requestKey)
    const storeNow = useTransactionStore.getState()
    const stillInStore =
      entry !== undefined &&
      (entry.storeStamp === storeNow.lastFetched[ledgerId] ||
        (storeNow.transactions[ledgerId] ?? EMPTY).some(
          (t) => t.date.getFullYear() === year && t.date.getMonth() === monthIndex
        ))
    const cached =
      entry !== undefined &&
      Date.now() - entry.at < MONTH_CACHE_TTL_MS &&
      attempt === lastAttempt.current &&
      stillInStore
    lastAttempt.current = attempt
    if (cached) {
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
      const failed = !!useTransactionStore.getState().error
      if (!failed) {
        fetchedMonths.set(requestKey, {
          at: Date.now(),
          storeStamp: useTransactionStore.getState().lastFetched[ledgerId],
        })
      }
      setDone({ key: requestKey, failed })
    })
    return () => {
      cancelled = true
    }
  }, [ledgerId, requestKey, year, monthIndex, monthNum, attempt, fetchTransactionsByMonth])

  const retry = useCallback(() => {
    setDone(null)
    setAttempt((n) => n + 1)
  }, [])

  let status: MonthStatus = 'loading'
  if (done && done.key === requestKey && !storeLoading) {
    status = done.failed && storeError ? 'error' : 'ready'
  }

  return { transactions, status, retry }
}
