import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import {
  loadMonthCached,
  useMonthTransactions,
  type MonthStatus,
} from '../../../entities/transaction/model/useMonthTransactions'
import {
  summarizeStatistics,
  trendMonthKeys,
  type StatisticsData,
} from '../lib/summarizeStatistics'

export interface Statistics {
  /** 선택한 달 조회 상태. 요약·분석은 이 상태를 따른다 */
  status: MonthStatus
  /** 앞선 5개월(추세·전월 비교) 조회 상태 */
  trendStatus: MonthStatus
  /** 선택한 달이 준비됐을 때만 값이 있다. 추세가 아직이면 trend의 앞 달은 0으로 보일 수 있으니 trendStatus를 확인한다 */
  data: StatisticsData | null
  /** 실패한 조회를 다시 시도한다(이미 읽은 달은 다시 읽지 않는다) */
  retry: () => void
}

/**
 * 통계: 선택한 달 + 앞선 5개월(최근 6개월 추세)을 월 단위로 조회하고 집계한다. month는 'YYYY-MM'.
 * 선택한 달을 먼저 읽고(요약이 먼저 보인다) 이어서 앞선 5개월을 한꺼번에 읽는다.
 * 읽기: 거래 월 최대 6개(선택한 달 1 + 앞선 5). 홈·내역과 같은 월 캐시를 쓰므로 5분 안에 읽은 달은 다시 읽지 않고,
 * 월을 한 달 옮기면 새로 필요한 달 1개만 읽는다. 전년 동월은 읽지 않는다.
 */
export function useStatistics(ledgerId: string | undefined, month: string): Statistics {
  const main = useMonthTransactions(ledgerId, month)
  const encryptionKey = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )
  const priorMonths = useMemo(() => trendMonthKeys(month).slice(0, -1), [month])
  const requestKey = ledgerId && encryptionKey ? `${ledgerId}_${month}` : null
  const [done, setDone] = useState<{ key: string; failed: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)

  // 앞선 달은 선택한 달 조회가 끝난 뒤에 읽는다. 동시에 읽으면 스토어의 공유 error 값을 서로 지워 실패를 놓칠 수 있다
  const mainReady = main.status === 'ready'

  useEffect(() => {
    if (!ledgerId || !requestKey || !mainReady) return
    let cancelled = false
    // 같은 달은 loadMonthCached가 캐시로 건너뛰고, 실패한 달만 다시 읽는다
    Promise.all(priorMonths.map((m) => loadMonthCached(ledgerId, m))).then((results) => {
      if (!cancelled) setDone({ key: requestKey, failed: results.some(Boolean) })
    })
    return () => {
      cancelled = true
    }
  }, [ledgerId, requestKey, priorMonths, attempt, mainReady])

  const retry = useCallback(() => {
    setDone(null)
    setAttempt((n) => n + 1)
    if (main.status === 'error') main.retry()
  }, [main])

  let trendStatus: MonthStatus = 'loading'
  if (done && done.key === requestKey) trendStatus = done.failed ? 'error' : 'ready'

  const data = useMemo(
    () =>
      main.status === 'ready'
        ? summarizeStatistics(main.transactions, month, {
            previousMonthReady: trendStatus === 'ready',
          })
        : null,
    [main.status, main.transactions, month, trendStatus]
  )

  return { status: main.status, trendStatus, data, retry }
}
