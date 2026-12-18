import { isLiabilityCategory } from '../../../lib/utils/asset'
import type { Asset } from '../../../entities/asset/model/types'
import type { Transaction } from '../../../entities/transaction/model/types'
import type { CategoryMap } from '../../../types'

/** month는 1~12 */
export interface MonthRef {
  year: number
  month: number
}

export interface MonthSummary {
  income: number
  expense: number
  incomeCount: number
  expenseCount: number
  /** 수입 - 지출 */
  net: number
  /** 수입 대비 지출 비율(0 이상, 반올림). 수입이 없으면 null */
  spentPercent: number | null
  /** 지출이 수입을 넘었는가(수입이 0이고 지출만 있어도 true) */
  overspent: boolean
}

export interface TopCategory {
  category: string
  amount: number
  /** 이달 지출 합계 대비 비율(0~100, 반올림) */
  percent: number
}

export interface NetWorthSummary {
  assets: number
  liabilities: number
  net: number
}

export function toMonthKey({ year, month }: MonthRef): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function parseMonthKey(key: string): MonthRef | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key)
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null
}

export function shiftMonth({ year, month }: MonthRef, delta: number): MonthRef {
  const index = year * 12 + (month - 1) + delta
  return { year: Math.floor(index / 12), month: (index % 12) + 1 }
}

export function currentMonth(now: Date = new Date()): MonthRef {
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function isSameMonth(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month
}

/** 스토어에 섞여 있는 다른 달 거래를 걸러 낸다 */
export function filterByMonth(transactions: Transaction[], { year, month }: MonthRef) {
  return transactions.filter((t) => {
    const date = t.date instanceof Date ? t.date : new Date(t.date)
    return date.getFullYear() === year && date.getMonth() === month - 1
  })
}

export function summarizeMonth(monthTransactions: Transaction[]): MonthSummary {
  let income = 0
  let expense = 0
  let incomeCount = 0
  let expenseCount = 0
  for (const t of monthTransactions) {
    if (t.type === 'income') {
      income += t.amount
      incomeCount += 1
    } else if (t.type === 'expense') {
      expense += t.amount
      expenseCount += 1
    }
  }
  return {
    income,
    expense,
    incomeCount,
    expenseCount,
    net: income - expense,
    spentPercent: income > 0 ? Math.round((expense / income) * 100) : null,
    overspent: expense > income,
  }
}

/** 대분류 기준 지출 상위 N개. 금액이 같으면 이름순으로 항상 같은 순서 */
export function topExpenseCategories(monthTransactions: Transaction[], limit = 3): TopCategory[] {
  const totals = new Map<string, number>()
  let expense = 0
  for (const t of monthTransactions) {
    if (t.type !== 'expense') continue
    totals.set(t.category1, (totals.get(t.category1) ?? 0) + t.amount)
    expense += t.amount
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([category, amount]) => ({
      category,
      amount,
      percent: expense > 0 ? Math.round((amount / expense) * 100) : 0,
    }))
}

/** 날짜 최신순 N건. 같은 날이면 나중에 기록한 거래가 위 */
export function recentTransactions(monthTransactions: Transaction[], limit = 4): Transaction[] {
  return [...monthTransactions]
    .sort(
      (a, b) =>
        b.date.getTime() - a.date.getTime() ||
        (b.createdAt?.getTime?.() ?? 0) - (a.createdAt?.getTime?.() ?? 0)
    )
    .slice(0, limit)
}

/** 순자산 = 활성 자산 합 - 부채 합(잔액 절댓값 기준, 자산 화면과 같은 계산) */
export function summarizeNetWorth(assets: Asset[], assetCategories?: CategoryMap): NetWorthSummary {
  let total = 0
  let liabilities = 0
  for (const asset of assets) {
    if (!asset.isActive) continue
    if (isLiabilityCategory(asset.category1, assetCategories))
      liabilities += Math.abs(asset.balance)
    else total += Math.abs(asset.balance)
  }
  return { assets: total, liabilities, net: total - liabilities }
}
