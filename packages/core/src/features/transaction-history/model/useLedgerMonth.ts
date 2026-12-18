import { useMemo } from 'react'
import { useMonthTransactions } from '../../../entities/transaction/model/useMonthTransactions'
import type { Transaction } from '../../../entities/transaction/model/types'

/**
 * 내역 화면의 한 달 거래: 월을 바꿀 때만 그 달을 조회하고 같은 달 재진입은 캐시를 쓴다(홈과 같은 캐시).
 * 읽기: 거래 월 1개. 돌려주는 목록은 그 달 거래만, 날짜 내림차순(같은 날은 작성 시각 내림차순).
 */
export function useLedgerMonth(ledgerId: string | undefined, month: string) {
  const { status, transactions, retry } = useMonthTransactions(ledgerId, month)
  const [year, monthNum] = month.split('-').map(Number)
  const monthTransactions = useMemo<Transaction[]>(
    () =>
      transactions
        .filter((t) => t.date.getFullYear() === year && t.date.getMonth() === monthNum - 1)
        .sort((a, b) => {
          const byDate = b.date.getTime() - a.date.getTime()
          if (byDate !== 0) return byDate
          return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
        }),
    [transactions, year, monthNum]
  )
  return { status, transactions: monthTransactions, retry }
}
