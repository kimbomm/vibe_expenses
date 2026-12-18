import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { useTransactionStore } from '../../../entities/transaction/model/store'
import type { Transaction } from '../../../entities/transaction/model/types'
import { summarizeMonth, type MonthSummary } from '../lib/summarizeMonth'

export type HomeSummaryStatus = 'loading' | 'ready' | 'error'

const EMPTY: Transaction[] = []

export interface HomeSummary extends MonthSummary {
  status: HomeSummaryStatus
  /** 월 조회를 다시 시도한다 */
  retry: () => void
}

/**
 * 홈 요약: 선택한 달 한 개만 조회(월 단위, 진입 시 1회)하고 요약·최근 거래·많이 쓴 곳을 계산한다.
 * month는 'YYYY-MM'. 암호화 키가 준비되기 전에는 조회하지 않고 loading으로 둔다.
 * 읽기: 거래 월 1개(이전 대시보드와 같음). 월을 바꿀 때만 해당 월을 추가로 조회한다.
 */
export function useHomeSummary(ledgerId: string | undefined, month: string): HomeSummary {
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

  useEffect(() => {
    if (!ledgerId || !requestKey) return
    let cancelled = false
    fetchTransactionsByMonth(ledgerId, year, monthNum).then(() => {
      if (cancelled) return
      // 스토어는 실패를 던지지 않고 error에 남긴다
      setDone({ key: requestKey, failed: !!useTransactionStore.getState().error })
    })
    return () => {
      cancelled = true
    }
  }, [ledgerId, requestKey, year, monthNum, attempt, fetchTransactionsByMonth])

  const retry = useCallback(() => {
    setDone(null)
    setAttempt((n) => n + 1)
  }, [])

  const summary = useMemo(
    () => summarizeMonth(transactions, year, monthNum),
    [transactions, year, monthNum]
  )

  let status: HomeSummaryStatus = 'loading'
  if (done && done.key === requestKey && !storeLoading) {
    status = done.failed && storeError ? 'error' : 'ready'
  }

  return { ...summary, status, retry }
}
