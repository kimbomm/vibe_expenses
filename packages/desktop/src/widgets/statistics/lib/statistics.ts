/**
 * PC 통계 집계 순수 함수. 화면(위젯)은 이 함수의 결과만 그린다.
 * 나중에 core의 통계 모델로 옮길 수 있게 React·스토어에 의존하지 않는다.
 * 금액을 읽을 수 없는(복호화 실패, NaN) 거래는 모든 합계·순위에서 빼고 건수만 센다.
 */
import { isReadableAmount } from '@vibe/core/lib/utils/amount'
import type { Transaction } from '@vibe/core/types'

/** 추세 막대에 보이는 달 수(월별 조회 6회) */
export const TREND_MONTHS = 6
/** 도넛·표 색을 따로 주는 상위 항목 수. 나머지는 "기타"(chart-6) */
export const DONUT_NAMED_COUNT = 5
export const OTHER_KEY = '__other__'

export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function shiftMonthKey(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number)
  return monthKeyOf(new Date(year, month - 1 + delta, 1))
}

/** 추세에 쓰는 달 키. 선택한 달을 마지막으로 오래된 달부터 */
export function trendMonthKeys(month: string, count = TREND_MONTHS): string[] {
  return Array.from({ length: count }, (_, i) => shiftMonthKey(month, i - (count - 1)))
}

export function inMonth(tx: Pick<Transaction, 'date'>, key: string): boolean {
  return monthKeyOf(tx.date) === key
}

export function transactionsOfMonth(txs: readonly Transaction[], key: string): Transaction[] {
  return txs.filter((tx) => inMonth(tx, key))
}

export interface MonthTotals {
  income: number
  expense: number
  net: number
  /** 금액을 읽을 수 없는 거래도 센다 */
  count: number
  incomeCount: number
  expenseCount: number
  /** 금액을 읽을 수 없어 합계에서 뺀 거래 수 */
  unreadableCount: number
}

/** 한 달 거래(이미 그 달로 거른 것)의 합계 */
export function totalsOf(monthTxs: readonly Transaction[]): MonthTotals {
  let income = 0
  let expense = 0
  let incomeCount = 0
  let expenseCount = 0
  let unreadableCount = 0
  for (const tx of monthTxs) {
    const readable = isReadableAmount(tx.amount)
    if (!readable) unreadableCount += 1
    if (tx.type === 'income') {
      incomeCount += 1
      if (readable) income += tx.amount
    } else {
      expenseCount += 1
      if (readable) expense += tx.amount
    }
  }
  return {
    income,
    expense,
    net: income - expense,
    count: monthTxs.length,
    incomeCount,
    expenseCount,
    unreadableCount,
  }
}

export interface TrendPoint extends MonthTotals {
  key: string
  /** "12월" */
  label: string
}

export function buildTrend(txs: readonly Transaction[], keys: readonly string[]): TrendPoint[] {
  return keys.map((key) => ({
    key,
    label: `${Number(key.split('-')[1])}월`,
    ...totalsOf(transactionsOfMonth(txs, key)),
  }))
}

/** 증감율(%). 비교할 값이 0이면 null(화면은 "전월 기록 없음") */
export function changeRate(current: number, previous: number): number | null {
  if (!(previous > 0)) return null
  return ((current - previous) / previous) * 100
}

/** 하루 평균. 이번 달이면 오늘까지의 날 수로 나눈다 */
export function dailyAverage(total: number, month: string, now: Date): number {
  const [year, monthNum] = month.split('-').map(Number)
  const daysInMonth = new Date(year, monthNum, 0).getDate()
  const days = monthKeyOf(now) === month ? now.getDate() : daysInMonth
  return days > 0 ? total / days : 0
}

export interface BreakdownItem {
  name: string
  amount: number
  /** 합계에서 차지하는 비율(0~1) */
  share: number
  count: number
  /** 색 순번 1~6(chart-N). 상위 5개는 1~5, 나머지는 6 */
  colorIndex: number
}

/** 이름별 합계(금액 큰 순). 읽을 수 없는 금액은 뺀다 */
export function breakdownBy(
  txs: readonly Transaction[],
  type: Transaction['type'],
  pick: (tx: Transaction) => string
): BreakdownItem[] {
  const map = new Map<string, { amount: number; count: number }>()
  let total = 0
  for (const tx of txs) {
    if (tx.type !== type || !isReadableAmount(tx.amount)) continue
    const name = pick(tx)
    const entry = map.get(name) ?? { amount: 0, count: 0 }
    entry.amount += tx.amount
    entry.count += 1
    map.set(name, entry)
    total += tx.amount
  }
  return Array.from(map, ([name, { amount, count }]) => ({ name, amount, count }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'ko'))
    .map((item, index) => ({
      ...item,
      share: total > 0 ? item.amount / total : 0,
      colorIndex: Math.min(index + 1, DONUT_NAMED_COUNT + 1),
    }))
}

export interface DonutSlice {
  key: string
  name: string
  amount: number
  colorIndex: number
}

/** 도넛 조각: 상위 5개 + 나머지를 묶은 "기타". 6개 이하면 묶지 않는다 */
export function donutSlices(items: readonly BreakdownItem[]): DonutSlice[] {
  if (items.length <= DONUT_NAMED_COUNT + 1) {
    return items.map((item) => ({
      key: item.name,
      name: item.name,
      amount: item.amount,
      colorIndex: item.colorIndex,
    }))
  }
  const head = items.slice(0, DONUT_NAMED_COUNT).map((item) => ({
    key: item.name,
    name: item.name,
    amount: item.amount,
    colorIndex: item.colorIndex,
  }))
  const rest = items.slice(DONUT_NAMED_COUNT)
  return [
    ...head,
    {
      key: OTHER_KEY,
      name: `기타 ${rest.length}개`,
      amount: rest.reduce((sum, item) => sum + item.amount, 0),
      colorIndex: DONUT_NAMED_COUNT + 1,
    },
  ]
}

/** 표 행이 가리키는 도넛 조각 키(호버 강조용) */
export function sliceKeyOf(items: readonly BreakdownItem[], name: string): string {
  if (items.length <= DONUT_NAMED_COUNT + 1) return name
  const index = items.findIndex((item) => item.name === name)
  return index >= 0 && index < DONUT_NAMED_COUNT ? name : OTHER_KEY
}

export interface WeekdayRow {
  /** 0=일 ~ 6=토 */
  day: number
  label: string
  count: number
  total: number
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']

/** 요일별 지출. 거래가 없는 요일도 0으로 넣어 표 모양이 고정된다 */
export function expenseByWeekday(txs: readonly Transaction[]): WeekdayRow[] {
  const rows: WeekdayRow[] = WEEKDAY_LABELS.map((label, day) => ({
    day,
    label,
    count: 0,
    total: 0,
  }))
  for (const tx of txs) {
    if (tx.type !== 'expense' || !isReadableAmount(tx.amount)) continue
    const row = rows[tx.date.getDay()]
    row.count += 1
    row.total += tx.amount
  }
  return rows
}

/** 금액 큰 순 상위 n건(읽을 수 없는 금액은 제외, 같으면 최근 날짜 먼저) */
export function topTransactions(
  txs: readonly Transaction[],
  type: Transaction['type'],
  limit = 5
): Transaction[] {
  return txs
    .filter((tx) => tx.type === type && isReadableAmount(tx.amount))
    .sort((a, b) => b.amount - a.amount || b.date.getTime() - a.date.getTime())
    .slice(0, limit)
}

export interface TypeIndicator {
  /** 건당 평균 */
  average: number
  max: number
  maxDate: Date | null
  count: number
}

export interface Indicators {
  expense: TypeIndicator
  income: TypeIndicator
}

function indicatorOf(txs: readonly Transaction[], type: Transaction['type']): TypeIndicator {
  const top = topTransactions(txs, type, 1)[0]
  const readable = txs.filter((tx) => tx.type === type && isReadableAmount(tx.amount))
  const total = readable.reduce((sum, tx) => sum + tx.amount, 0)
  return {
    average: readable.length > 0 ? total / readable.length : 0,
    max: top?.amount ?? 0,
    maxDate: top?.date ?? null,
    count: readable.length,
  }
}

export function indicatorsOf(txs: readonly Transaction[]): Indicators {
  return { expense: indicatorOf(txs, 'expense'), income: indicatorOf(txs, 'income') }
}

/** 추세에서 인접한 달 비교 문구용: 지출이 전월보다 늘었는지 줄었는지 */
export function describeChange(rate: number | null): string {
  if (rate === null) return '전월 기록 없음'
  const rounded = Math.round(Math.abs(rate))
  if (rounded === 0) return '전월과 같아요'
  return `전월 ${rate > 0 ? '+' : '−'}${rounded}%`
}
