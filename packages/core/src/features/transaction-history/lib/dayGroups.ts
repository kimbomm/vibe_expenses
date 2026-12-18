import type { Transaction } from '../../../entities/transaction/model/types'
import { isReadableAmount } from '../../../lib/utils/amount'

export interface DaySummary {
  income: number
  expense: number
  /** 그 날 거래 건수(금액을 읽을 수 없는 거래 포함) */
  count: number
  /** 금액을 읽을 수 없어 합계에서 뺀 거래 수 */
  unreadableCount: number
}

/** 날짜(로컬) → 'YYYY-MM-DD' */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** 달력 칸에 쓸 날짜별 수입·지출 합계. 키는 dayKey */
export function summarizeByDay(transactions: readonly Transaction[]): Map<string, DaySummary> {
  const map = new Map<string, DaySummary>()
  for (const tx of transactions) {
    const key = dayKey(tx.date)
    const entry = map.get(key) ?? { income: 0, expense: 0, count: 0, unreadableCount: 0 }
    if (!isReadableAmount(tx.amount)) entry.unreadableCount += 1
    else if (tx.type === 'income') entry.income += tx.amount
    else entry.expense += tx.amount
    entry.count += 1
    map.set(key, entry)
  }
  return map
}

/** 그 날짜의 거래만(날짜 순서는 입력 순서 유지) */
export function transactionsOnDay(transactions: readonly Transaction[], day: Date): Transaction[] {
  const key = dayKey(day)
  return transactions.filter((tx) => dayKey(tx.date) === key)
}

/** 목록 보기용: 날짜별 묶음(입력이 날짜 내림차순이면 묶음도 최신 날짜 먼저) */
export function groupByDay(
  transactions: readonly Transaction[]
): Array<{ key: string; date: Date; items: Transaction[] }> {
  const groups: Array<{ key: string; date: Date; items: Transaction[] }> = []
  for (const tx of transactions) {
    const key = dayKey(tx.date)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push(tx)
    else groups.push({ key, date: tx.date, items: [tx] })
  }
  return groups
}
