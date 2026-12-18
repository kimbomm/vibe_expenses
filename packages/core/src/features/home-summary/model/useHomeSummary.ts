import { useMemo } from 'react'
import {
  MONTH_CACHE_TTL_MS,
  useMonthTransactions,
  type MonthStatus,
} from '../../../entities/transaction/model/useMonthTransactions'
import { summarizeMonth, type MonthSummary } from '../lib/summarizeMonth'

export type HomeSummaryStatus = MonthStatus

/** 이미 조회한 달을 다시 읽지 않는 시간(월 조회 캐시와 같다) */
export const HOME_MONTH_CACHE_TTL_MS = MONTH_CACHE_TTL_MS

export interface HomeSummary extends MonthSummary {
  status: HomeSummaryStatus
  /** 월 조회를 다시 시도한다 */
  retry: () => void
}

/**
 * 홈 요약: 선택한 달 한 개만 조회(월 단위, 진입 시 1회)하고 요약·최근 거래·많이 쓴 곳을 계산한다.
 * month는 'YYYY-MM'. 조회와 캐시는 `useMonthTransactions`가 맡는다(내역 화면과 같은 캐시를 쓴다).
 * 읽기: 거래 월 1개(이전 대시보드와 같음). 월을 바꿀 때만 해당 월을 추가로 조회하고, 5분 안에 이미 조회한 달은 다시 읽지 않는다.
 */
export function useHomeSummary(ledgerId: string | undefined, month: string): HomeSummary {
  const [year, monthNum] = month.split('-').map(Number)
  const { status, transactions, retry } = useMonthTransactions(ledgerId, month)
  const summary = useMemo(
    () => summarizeMonth(transactions, year, monthNum),
    [transactions, year, monthNum]
  )
  return { ...summary, status, retry }
}
