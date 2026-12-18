import { format } from 'date-fns'
import type { Transaction, TransactionType } from '@vibe/core/types'

// PC 내역·검색 전용 순수 함수. 모바일과 같은 규칙이 core에 생기면 core 것으로 바꿔 쓴다.

export interface TransactionFilter {
  type: 'all' | TransactionType
  /** 대분류 이름. null이면 전체 */
  category1: string | null
  /** 소분류 이름. category1이 있을 때만 의미가 있다 */
  category2: string | null
  /** 결제수단 1단계 이름. null이면 전체(지출 거래에만 있다) */
  payment1: string | null
  /** 작성자 사용자 ID. null이면 전체 */
  authorId: string | null
  /** 검색어(공백 제거·소문자 비교). 빈 문자열이면 조건 없음 */
  query: string
}

export const EMPTY_FILTER: TransactionFilter = {
  type: 'all',
  category1: null,
  category2: null,
  payment1: null,
  authorId: null,
  query: '',
}

function normalizeText(value?: string): string {
  return (value ?? '').toLowerCase().trim()
}

/** 검색어가 내역·메모·카테고리·결제수단 어디에든 들어 있으면 true */
export function matchesQuery(tx: Transaction, query: string): boolean {
  const q = normalizeText(query)
  if (!q) return true
  const haystack = normalizeText(
    [
      tx.description,
      // 내역을 비운 거래는 화면에 소분류명이 제목으로 보이므로 그 이름으로도 찾는다
      tx.category2,
      tx.memo,
      tx.category1,
      tx.paymentMethod1,
      tx.paymentMethod2,
    ]
      .filter(Boolean)
      .join(' ')
  )
  return haystack.includes(q)
}

export function filterTransactions(list: Transaction[], filter: TransactionFilter): Transaction[] {
  return list.filter((tx) => {
    if (filter.type !== 'all' && tx.type !== filter.type) return false
    if (filter.category1 !== null && tx.category1 !== filter.category1) return false
    if (filter.category2 !== null && tx.category2 !== filter.category2) return false
    if (filter.payment1 !== null && tx.paymentMethod1 !== filter.payment1) return false
    if (filter.authorId !== null && tx.createdBy !== filter.authorId) return false
    return matchesQuery(tx, filter.query)
  })
}

/** 종류·카테고리·결제수단 조건이 몇 개 걸려 있는지(작성자·검색어는 세지 않는다) */
export function countActiveFilters(filter: TransactionFilter): number {
  return [
    filter.type !== 'all',
    filter.category1 !== null,
    filter.category2 !== null,
    filter.payment1 !== null,
  ].filter(Boolean).length
}

export function sortByDateDesc(list: Transaction[]): Transaction[] {
  return [...list].sort((a, b) => b.date.getTime() - a.date.getTime())
}

export interface TransactionTotals {
  income: number
  expense: number
  count: number
}

export function summarizeTransactions(list: Transaction[]): TransactionTotals {
  let income = 0
  let expense = 0
  for (const tx of list) {
    if (tx.type === 'income') income += tx.amount
    else expense += tx.amount
  }
  return { income, expense, count: list.length }
}

/** 로컬 날짜 기준 'yyyy-MM-dd' */
export function dateKeyOf(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/** 날짜별 수입·지출 합계(달력 칸에 쓴다) */
export function totalsByDate(list: Transaction[]): Map<string, TransactionTotals> {
  const map = new Map<string, TransactionTotals>()
  for (const tx of list) {
    const key = dateKeyOf(tx.date)
    const entry = map.get(key) ?? { income: 0, expense: 0, count: 0 }
    if (tx.type === 'income') entry.income += tx.amount
    else entry.expense += tx.amount
    entry.count += 1
    map.set(key, entry)
  }
  return map
}

/** 그 달('YYYY-MM')에 속한 거래만 */
export function inMonth(list: Transaction[], year: number, monthIndex: number): Transaction[] {
  return list.filter((tx) => tx.date.getFullYear() === year && tx.date.getMonth() === monthIndex)
}

/** 달력 칸에 쓰는 짧은 금액: 8,500 → "8.5천", 12,000 → "1.2만", 3,200,000 → "320만", 100,000,000 → "1억" */
export function compactWon(amount: number): string {
  const value = Math.abs(amount)
  const trim = (n: number) => String(Math.round(n * 10) / 10).replace(/\.0$/, '')
  if (value >= 100_000_000) return `${trim(value / 100_000_000)}억`
  if (value >= 100_000) return `${Math.round(value / 10_000).toLocaleString('ko-KR')}만`
  if (value >= 10_000) return `${trim(value / 10_000)}만`
  if (value >= 1_000) return `${trim(value / 1_000)}천`
  return String(value)
}
