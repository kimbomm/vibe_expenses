import { useCallback, useEffect, useRef, useState } from 'react'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { getTransactionsByLedgerAndMonths } from '@vibe/core/entities/transaction/api/transactionApi'
import { decryptTransactions } from '@vibe/core/entities/transaction/lib/transactionCrypto'
import type { Transaction } from '@vibe/core/types'
import { periodCacheKey, resolveSearchPeriod, type SearchPeriod } from '../lib/searchPeriod'
import { readSearchCache, writeSearchCache } from './searchCache'

export type SearchLoadStatus = 'idle' | 'loading' | 'ready' | 'error'

/**
 * 검색 대상 거래 불러오기. 기간(`period`)이 바뀔 때만 서버에서 읽고, 검색어·필터는 읽어 온 거래를
 * 화면에서 걸러 낸다(입력 중 서버 요청 없음). 현재 가계부만 대상이다.
 * 읽기: 기간의 월 수만큼(최근 3개월 = 월 3개). 같은 기간은 5분 안에 다시 읽지 않는다.
 * 모바일이 core에 만드는 검색 훅이 나오면 그쪽으로 바꾼다.
 */
export function useTransactionSearch(ledgerId: string | undefined, period: SearchPeriod) {
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )
  const resolution = resolveSearchPeriod(period)
  const monthKeys = resolution.ok ? resolution.monthKeys : null
  const requestKey = ledgerId && monthKeys ? periodCacheKey(ledgerId, monthKeys) : null

  const [result, setResult] = useState<{
    key: string
    status: 'ready' | 'error'
    transactions: Transaction[]
  } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const lastAttempt = useRef(0)

  useEffect(() => {
    if (!ledgerId || !requestKey || !monthKeys || !encryptionKey) return
    let cancelled = false
    const force = attempt !== lastAttempt.current
    lastAttempt.current = attempt
    const cached = force ? null : readSearchCache(requestKey)
    if (cached) {
      void Promise.resolve().then(() => {
        if (!cancelled) setResult({ key: requestKey, status: 'ready', transactions: cached })
      })
      return () => {
        cancelled = true
      }
    }
    getTransactionsByLedgerAndMonths(ledgerId, monthKeys)
      .then((list) => decryptTransactions(list, encryptionKey))
      .then((list) => {
        if (cancelled) return
        writeSearchCache(requestKey, list)
        setResult({ key: requestKey, status: 'ready', transactions: list })
      })
      .catch(() => {
        // 오류 내용에는 값이 섞일 수 있어 화면·로그에 쓰지 않는다
        if (!cancelled) setResult({ key: requestKey, status: 'error', transactions: [] })
      })
    return () => {
      cancelled = true
    }
    // monthKeys는 requestKey에서 정해지는 값이다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId, requestKey, encryptionKey, attempt])

  const retry = useCallback(() => {
    setResult(null)
    setAttempt((n) => n + 1)
  }, [])

  let status: SearchLoadStatus = 'idle'
  if (requestKey && encryptionKey) {
    status = result && result.key === requestKey ? result.status : 'loading'
  }

  return {
    status,
    transactions: result && result.key === requestKey ? result.transactions : [],
    /** 기간이 잘못됐을 때 칸 아래에 보여 줄 문구 */
    periodError: resolution.ok ? null : resolution.error,
    /** 이 기간이 읽는 월 수 */
    monthCount: monthKeys?.length ?? 0,
    retry,
  }
}
