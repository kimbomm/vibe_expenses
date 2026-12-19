import { useMemo } from 'react'
import { useMonthTransactions } from '@vibe/core/entities/transaction/model/useMonthTransactions'
import type { MonthStatus } from '@vibe/core/entities/transaction/model/useMonthTransactions'
import {
  buildTrend,
  totalsOf,
  transactionsOfMonth,
  trendMonthKeys,
  type MonthTotals,
  type TrendPoint,
} from '../lib/statistics'
import type { Transaction } from '@vibe/core/types'

export interface StatisticsMonths {
  /** 선택한 달 조회 상태. 요약·분석은 이것만 기다린다 */
  status: MonthStatus
  /** 6개월 추세 조회 상태(여섯 달이 모두 끝나야 ready) */
  trendStatus: MonthStatus
  /** 선택한 달 거래 */
  transactions: Transaction[]
  totals: MonthTotals
  /** 전월 합계(추세 6개월 안에 있어 추가 조회 없음). 아직 못 읽었으면 null */
  prevTotals: MonthTotals | null
  trend: TrendPoint[]
  /** 추세의 선택한 달 이전 달들에서 합계에서 뺀(읽을 수 없는) 거래 수 */
  trendOnlyUnreadable: number
  retry: () => void
}

/**
 * 통계 화면 데이터: 선택한 달부터 6개월을 월 단위로 조회한다(`useMonthTransactions` ×6).
 * 읽기: 거래 월 최대 6개(진입 시). 5분 안에 이미 조회한 달은 다시 읽지 않으므로
 * 월을 한 달 옮기면 새 달 1개만 추가로 읽고, 홈·내역에서 본 달은 읽지 않는다.
 */
export function useStatisticsMonths(ledgerId: string | undefined, month: string): StatisticsMonths {
  const keys = useMemo(() => trendMonthKeys(month), [month])
  // 달 수가 고정이므로 훅 호출 수도 항상 같다
  const r0 = useMonthTransactions(ledgerId, keys[0])
  const r1 = useMonthTransactions(ledgerId, keys[1])
  const r2 = useMonthTransactions(ledgerId, keys[2])
  const r3 = useMonthTransactions(ledgerId, keys[3])
  const r4 = useMonthTransactions(ledgerId, keys[4])
  const r5 = useMonthTransactions(ledgerId, keys[5])
  const results = [r0, r1, r2, r3, r4, r5]
  const current = r5
  // 모든 결과는 같은 스토어 배열을 가리킨다
  const all = current.transactions

  const transactions = useMemo(() => transactionsOfMonth(all, month), [all, month])
  const totals = useMemo(() => totalsOf(transactions), [transactions])
  const trend = useMemo(() => buildTrend(all, keys), [all, keys])

  const statuses = results.map((r) => r.status)
  const trendStatus: MonthStatus = statuses.includes('error')
    ? 'error'
    : statuses.every((s) => s === 'ready')
      ? 'ready'
      : 'loading'

  const prevStatus = r4.status
  const prevTotals = prevStatus === 'ready' ? trend[trend.length - 2] : null
  const trendOnlyUnreadable = trend
    .slice(0, -1)
    .reduce((sum, point) => sum + point.unreadableCount, 0)

  // 실패한 달만 다시 읽는다(성공한 달은 캐시)
  const retry = () => {
    results.forEach((r) => {
      if (r.status === 'error') r.retry()
    })
  }

  return {
    status: current.status,
    trendStatus,
    transactions,
    totals,
    prevTotals,
    trend,
    trendOnlyUnreadable,
    retry,
  }
}
