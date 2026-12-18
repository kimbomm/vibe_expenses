import type { Transaction } from '../../../entities/transaction/model/types'

export interface TopCategory {
  category: string
  amount: number
  /** 그 달 지출에서 차지하는 비율 (0~1) */
  share: number
}

export interface MonthSummary {
  income: number
  expense: number
  /** 수입 - 지출 */
  net: number
  /** 지출 / 수입 (0 이상, 수입이 0이면 null). 1을 넘으면 수입보다 더 쓴 것 */
  spentRatio: number | null
  count: number
  /** 수입·지출 각각의 건수 */
  incomeCount: number
  expenseCount: number
  /** 날짜 내림차순 최근 거래 */
  recent: Transaction[]
  /** 대분류별 지출 상위 */
  topCategories: TopCategory[]
}

export const HOME_RECENT_COUNT = 3
export const HOME_TOP_CATEGORY_COUNT = 3

function inMonth(tx: Transaction, year: number, month: number): boolean {
  const date = tx.date instanceof Date ? tx.date : new Date(tx.date)
  return date.getFullYear() === year && date.getMonth() === month - 1
}

/** 홈 요약용 집계. month는 1~12 */
export function summarizeMonth(
  transactions: readonly Transaction[],
  year: number,
  month: number
): MonthSummary {
  const monthTx = transactions.filter((tx) => inMonth(tx, year, month))

  let income = 0
  let expense = 0
  let incomeCount = 0
  let expenseCount = 0
  const byCategory = new Map<string, number>()
  for (const tx of monthTx) {
    if (tx.type === 'income') {
      income += tx.amount
      incomeCount += 1
    } else {
      expense += tx.amount
      expenseCount += 1
      byCategory.set(tx.category1, (byCategory.get(tx.category1) ?? 0) + tx.amount)
    }
  }

  const recent = [...monthTx]
    .sort((a, b) => {
      const byDate = b.date.getTime() - a.date.getTime()
      if (byDate !== 0) return byDate
      return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
    })
    .slice(0, HOME_RECENT_COUNT)

  const topCategories = Array.from(byCategory, ([category, amount]) => ({
    category,
    amount,
    share: expense > 0 ? amount / expense : 0,
  }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, HOME_TOP_CATEGORY_COUNT)

  return {
    income,
    expense,
    net: income - expense,
    spentRatio: income > 0 ? expense / income : null,
    count: monthTx.length,
    incomeCount,
    expenseCount,
    recent,
    topCategories,
  }
}
