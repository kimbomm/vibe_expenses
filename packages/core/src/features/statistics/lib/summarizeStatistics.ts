import type { Transaction } from '../../../entities/transaction/model/types'
import { isReadableAmount, unreadableAmountNotice } from '../../../lib/utils/amount'
import { getTransactionTitle } from '../../../lib/utils/transactionDraft'

/**
 * 통계 집계(순수 함수). 두 셸이 함께 쓴다.
 * 금액을 읽을 수 없는(복호화 실패) 거래는 모든 합계·순위에서 빼고 건수만 센다(NaN이 차트로 가지 않는다).
 * 복호화된 값은 문구로 만들 때도 로그·분석 도구로 보내지 않는다.
 */

/** 추세 막대 개수(선택한 달 포함 최근 6개월) */
export const STATISTICS_TREND_MONTHS = 6
/** Top 거래 개수 */
export const STATISTICS_TOP_COUNT = 5

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const
/** 요일 표시 순서: 월요일부터 */
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

export function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

/** 'YYYY-MM' → [연, 월(1~12)] */
export function parseMonthKey(month: string): [number, number] {
  const [year, monthNum] = month.split('-').map(Number)
  return [year, monthNum]
}

/** month에서 delta개월 이동한 'YYYY-MM' */
export function shiftMonthKey(month: string, delta: number): string {
  const [year, monthNum] = parseMonthKey(month)
  const date = new Date(year, monthNum - 1 + delta, 1)
  return toMonthKey(date.getFullYear(), date.getMonth() + 1)
}

/** 추세에 쓰는 달 목록. 오래된 달 → 선택한 달 순서, 기본 6개 */
export function trendMonthKeys(month: string, count: number = STATISTICS_TREND_MONTHS): string[] {
  return Array.from({ length: count }, (_, i) => shiftMonthKey(month, i - (count - 1)))
}

function inMonth(tx: Transaction, year: number, monthNum: number): boolean {
  const date = tx.date instanceof Date ? tx.date : new Date(tx.date)
  return date.getFullYear() === year && date.getMonth() === monthNum - 1
}

/** 한 달 거래만 거른다 */
export function filterMonth(transactions: readonly Transaction[], month: string): Transaction[] {
  const [year, monthNum] = parseMonthKey(month)
  return transactions.filter((tx) => inMonth(tx, year, monthNum))
}

export interface MonthTotals {
  income: number
  expense: number
  /** 수입 - 지출 */
  net: number
  /** 건수(금액을 읽을 수 없는 거래 포함) */
  count: number
  /** 금액을 읽을 수 없어 합계에서 뺀 건수 */
  unreadableCount: number
}

function totalsOf(monthTx: readonly Transaction[]): MonthTotals {
  let income = 0
  let expense = 0
  let unreadableCount = 0
  for (const tx of monthTx) {
    if (!isReadableAmount(tx.amount)) {
      unreadableCount += 1
      continue
    }
    if (tx.type === 'income') income += tx.amount
    else expense += tx.amount
  }
  return { income, expense, net: income - expense, count: monthTx.length, unreadableCount }
}

export interface TrendPoint extends MonthTotals {
  /** 'YYYY-MM' */
  month: string
  /** '12월' */
  label: string
  /** 선택한 달인지 */
  selected: boolean
}

/** 월별 수입·지출 추세. months는 trendMonthKeys 결과(마지막이 선택한 달) */
export function summarizeTrend(
  transactions: readonly Transaction[],
  months: readonly string[]
): TrendPoint[] {
  return months.map((month, index) => ({
    month,
    label: `${parseMonthKey(month)[1]}월`,
    selected: index === months.length - 1,
    ...totalsOf(filterMonth(transactions, month)),
  }))
}

export type StatisticsKind = 'expense' | 'income'

export interface CategorySlice {
  /** 대분류 이름 */
  name: string
  amount: number
  /** 합계에서 차지하는 비율(0~1) */
  share: number
  /** 화면에 보이는 정수 퍼센트. 조각들의 합이 100이 되도록 최대잔여법으로 맞춘다(합계가 0이면 모두 0) */
  percent: number
  count: number
}

/** 비율(합 1)을 정수 퍼센트로 바꾸되 합이 정확히 100이 되게 한다(최대잔여법) */
export function roundPercents(shares: readonly number[]): number[] {
  const total = shares.reduce((sum, v) => sum + v, 0)
  if (total <= 0) return shares.map(() => 0)
  const raw = shares.map((v) => (v / total) * 100)
  const floors = raw.map(Math.floor)
  let left = 100 - floors.reduce((sum, v) => sum + v, 0)
  const order = raw
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    floors[i] += 1
    left -= 1
  }
  return floors
}

export interface Breakdown {
  total: number
  slices: CategorySlice[]
}

function breakdownBy(
  monthTx: readonly Transaction[],
  kind: StatisticsKind,
  keyOf: (tx: Transaction) => string
): Breakdown {
  const map = new Map<string, { amount: number; count: number }>()
  let total = 0
  for (const tx of monthTx) {
    if (tx.type !== kind || !isReadableAmount(tx.amount)) continue
    total += tx.amount
    const key = keyOf(tx)
    const current = map.get(key) ?? { amount: 0, count: 0 }
    map.set(key, { amount: current.amount + tx.amount, count: current.count + 1 })
  }
  const sorted = Array.from(map, ([name, v]) => ({
    name,
    amount: v.amount,
    count: v.count,
    share: total > 0 ? v.amount / total : 0,
  })).sort((a, b) => b.amount - a.amount)
  const percents = roundPercents(sorted.map((x) => x.share))
  const slices = sorted.map((x, i) => ({ ...x, percent: percents[i] }))
  return { total, slices }
}

/** 대분류별 합계(지출 또는 수입), 금액 큰 순서 */
export function summarizeCategories(
  monthTx: readonly Transaction[],
  kind: StatisticsKind
): Breakdown {
  return breakdownBy(monthTx, kind, (tx) => tx.category1)
}

/** 결제수단(1단계)별 지출, 금액 큰 순서. 비어 있으면 "미지정" */
export function summarizePaymentMethods(monthTx: readonly Transaction[]): Breakdown {
  return breakdownBy(monthTx, 'expense', (tx) => tx.paymentMethod1?.trim() || '미지정')
}

export interface WeekdayStat {
  /** '월' */
  label: string
  total: number
  count: number
}

/** 요일별 지출(월~일 7칸, 없는 요일은 0) */
export function summarizeWeekdays(monthTx: readonly Transaction[]): WeekdayStat[] {
  const stats = WEEKDAY_ORDER.map((day) => ({
    day,
    label: WEEKDAY_LABELS[day],
    total: 0,
    count: 0,
  }))
  for (const tx of monthTx) {
    if (tx.type !== 'expense' || !isReadableAmount(tx.amount)) continue
    const stat = stats.find((s) => s.day === tx.date.getDay())
    if (!stat) continue
    stat.total += tx.amount
    stat.count += 1
  }
  return stats.map(({ label, total, count }) => ({ label, total, count }))
}

export interface TopTransaction {
  id: string
  /** 내역, 비어 있으면 소분류 이름 */
  title: string
  category1: string
  category2: string
  amount: number
  date: Date
}

/** 금액 큰 순서 Top N(읽을 수 없는 금액은 제외) */
export function summarizeTop(
  monthTx: readonly Transaction[],
  kind: StatisticsKind,
  limit: number = STATISTICS_TOP_COUNT
): TopTransaction[] {
  return monthTx
    .filter((tx) => tx.type === kind && isReadableAmount(tx.amount))
    .sort((a, b) => b.amount - a.amount || b.date.getTime() - a.date.getTime())
    .slice(0, limit)
    .map((tx) => ({
      id: tx.id,
      title: getTransactionTitle(tx),
      category1: tx.category1,
      category2: tx.category2,
      amount: tx.amount,
      date: tx.date,
    }))
}

export interface StatisticsMetrics {
  expenseCount: number
  incomeCount: number
  /** 지출 건당 평균(원 단위로 반올림, 읽을 수 있는 지출만). 지출이 없으면 null */
  avgExpensePerTransaction: number | null
  /** 하루 평균 지출(원 단위 반올림). 이번 달은 오늘까지의 날수, 지난 달은 그 달의 날수로 나눈다 */
  avgExpensePerDay: number | null
  /** 저축률 = 순수입 / 수입(0~1, 음수 가능). 수입이 없으면 null */
  savingsRate: number | null
  topExpense: TopTransaction | null
  topIncome: TopTransaction | null
}

/** 하루 평균에 쓰는 날수. 이번 달이면 오늘까지, 아니면 그 달의 총 일수 */
export function elapsedDays(month: string, today: Date): number {
  const [year, monthNum] = parseMonthKey(month)
  const daysInMonth = new Date(year, monthNum, 0).getDate()
  if (today.getFullYear() === year && today.getMonth() === monthNum - 1) return today.getDate()
  return daysInMonth
}

export function summarizeMetrics(
  monthTx: readonly Transaction[],
  month: string,
  today: Date = new Date()
): StatisticsMetrics {
  const totals = totalsOf(monthTx)
  const readableExpense = monthTx.filter(
    (tx) => tx.type === 'expense' && isReadableAmount(tx.amount)
  ).length
  const days = elapsedDays(month, today)
  return {
    expenseCount: monthTx.filter((tx) => tx.type === 'expense').length,
    incomeCount: monthTx.filter((tx) => tx.type === 'income').length,
    avgExpensePerTransaction:
      readableExpense > 0 ? Math.round(totals.expense / readableExpense) : null,
    avgExpensePerDay: readableExpense > 0 && days > 0 ? Math.round(totals.expense / days) : null,
    savingsRate: totals.income > 0 ? totals.net / totals.income : null,
    topExpense: summarizeTop(monthTx, 'expense', 1)[0] ?? null,
    topIncome: summarizeTop(monthTx, 'income', 1)[0] ?? null,
  }
}

export interface Comparison {
  /** 비교 대상 금액 */
  previous: number
  /** 증감률(절댓값, 0~). 소수 첫째 자리에서 반올림한 정수 퍼센트 */
  percent: number
  direction: 'up' | 'down' | 'same'
  /** 현재 / 비교 대상. 2배 이상 늘었을 때 "전월의 N배"로 말하는 데 쓴다 */
  ratio: number
  /** 비교하는 두 달 중 하나라도 읽을 수 없는 금액이 빠져 있어 퍼센트가 불완전하다 */
  incomplete: boolean
}

/** 비교 대상이 0이거나 읽을 수 없으면 null(0으로 나누지 않는다) */
export function compare(
  current: number,
  previous: number | null,
  incomplete: boolean = false
): Comparison | null {
  if (previous === null || !isReadableAmount(previous) || previous <= 0) return null
  if (!isReadableAmount(current)) return null
  const percent = Math.round((Math.abs(current - previous) / previous) * 100)
  const direction = percent === 0 ? 'same' : current > previous ? 'up' : 'down'
  return { previous, percent, direction, ratio: current / previous, incomplete }
}

/**
 * 전월 대비 문장. 증가는 100% 미만이면 "전월보다 42% 많아요", 2배 이상이면 "전월의 2.5배예요"
 * (10배 미만 소수 1자리, 100배 미만 정수, 그 이상 "전월의 100배가 넘어요"). 감소는 99%까지만 쓴다
 */
export function describeExpenseComparison(comparison: Comparison | null): string | null {
  if (!comparison) return null
  const base = describeChange(comparison)
  return comparison.incomplete ? `${base} · 일부 금액 제외` : base
}

function describeChange({ direction, percent, ratio }: Comparison): string {
  if (direction === 'same') return '전월과 비슷해요'
  if (direction === 'down') {
    // 거래가 남아 있는데 반올림으로 100%가 되지는 않게 한다(0원이면 정말 100% 줄었다)
    const shown = ratio > 0 ? Math.min(percent, 99) : percent
    return `전월보다 ${shown}% 적어요`
  }
  if (percent < 100) return `전월보다 ${percent}% 많아요`
  return `전월의 ${describeTimes(ratio)}`
}

function describeTimes(ratio: number): string {
  if (ratio >= 100) return '100배가 넘어요'
  const shown = ratio < 10 ? Math.round(ratio * 10) / 10 : Math.round(ratio)
  if (shown >= 100) return '100배가 넘어요'
  return `${shown}배예요`
}

export interface StatisticsData {
  month: string
  totals: MonthTotals
  /** 전월 합계. 전월을 아직 읽지 못했으면 null */
  previousTotals: MonthTotals | null
  expenseComparison: Comparison | null
  trend: TrendPoint[]
  expenseCategories: Breakdown
  incomeCategories: Breakdown
  paymentMethods: Breakdown
  weekdays: WeekdayStat[]
  topExpenses: TopTransaction[]
  topIncomes: TopTransaction[]
  metrics: StatisticsMetrics
  /** 선택한 달에서 합계에 못 넣은 건수 안내("금액을 읽을 수 없는 항목 N건은 합계에서 빠졌어요"). 없으면 null */
  unreadableNotice: string | null
  /** 추세의 다른 달에서 빠진 건수 안내. 없으면 null */
  trendUnreadableNotice: string | null
  /** 스크린 리더용 요약 문구(차트 텍스트 대체) */
  trendDescription: string
  expenseCategoryDescription: string
}

function won(value: number): string {
  return `${new Intl.NumberFormat('ko-KR').format(Math.round(value))}원`
}

/** 추세 차트의 텍스트 대체: "12월 수입 3,200,000원, 지출 1,284,500원" 을 달마다 이어 붙인다 */
export function describeTrend(trend: readonly TrendPoint[]): string {
  const parts = trend.map((p) => `${p.label} 수입 ${won(p.income)}, 지출 ${won(p.expense)}`)
  return `최근 ${trend.length}개월 수입과 지출. ${parts.join('. ')}`
}

/** 카테고리 비중의 텍스트 대체: "식비 32%(412,000원), 주거 25%(…)" */
export function describeBreakdown(title: string, breakdown: Breakdown, limit = 6): string {
  if (breakdown.slices.length === 0) return `${title} 기록이 없어요`
  const top = breakdown.slices
    .slice(0, limit)
    .map((s) => `${s.name} ${s.percent}%(${won(s.amount)})`)
  const rest = breakdown.slices.length - top.length
  return `${title} 합계 ${won(breakdown.total)}. ${top.join(', ')}${rest > 0 ? ` 외 ${rest}개` : ''}`
}

/**
 * 통계 화면 전체 집계.
 * previousMonthReady가 false면(전월을 아직 읽는 중이거나 실패) 전월 비교는 만들지 않는다.
 */
export function summarizeStatistics(
  transactions: readonly Transaction[],
  month: string,
  options: { previousMonthReady?: boolean; today?: Date } = {}
): StatisticsData {
  const { previousMonthReady = true, today } = options
  const monthTx = filterMonth(transactions, month)
  const totals = totalsOf(monthTx)
  const trend = summarizeTrend(transactions, trendMonthKeys(month))
  const previousTotals = previousMonthReady ? trend[trend.length - 2] : null
  const expenseCategories = summarizeCategories(monthTx, 'expense')
  const incomeCategories = summarizeCategories(monthTx, 'income')
  const trendUnreadable = trend
    .filter((p) => !p.selected)
    .reduce((sum, p) => sum + p.unreadableCount, 0)

  return {
    month,
    totals,
    previousTotals: previousTotals ?? null,
    expenseComparison: previousTotals
      ? compare(
          totals.expense,
          previousTotals.expense,
          totals.unreadableCount > 0 || previousTotals.unreadableCount > 0
        )
      : null,
    trend,
    expenseCategories,
    incomeCategories,
    paymentMethods: summarizePaymentMethods(monthTx),
    weekdays: summarizeWeekdays(monthTx),
    topExpenses: summarizeTop(monthTx, 'expense'),
    topIncomes: summarizeTop(monthTx, 'income'),
    metrics: summarizeMetrics(monthTx, month, today),
    unreadableNotice: unreadableAmountNotice(totals.unreadableCount),
    trendUnreadableNotice: unreadableAmountNotice(trendUnreadable),
    trendDescription: describeTrend(trend),
    expenseCategoryDescription: describeBreakdown('지출', expenseCategories),
  }
}
