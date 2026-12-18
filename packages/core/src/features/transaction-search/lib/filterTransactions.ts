import type { Transaction, TransactionType } from '../../../entities/transaction/model/types'
import { getTransactionTitle } from '../../../lib/utils/transactionDraft'
import { isReadableAmount } from '../../../lib/utils/amount'

/**
 * 내역·검색이 함께 쓰는 거래 거름 조건. 모두 이미 불러온 거래를 클라이언트에서 거르므로 서버 요청이 없다.
 * 빈 문자열/null/'all'은 "거르지 않음".
 */
export interface TransactionFilter {
  /** 검색어. 내역·메모·카테고리·결제수단에서 찾는다(대소문자 무시) */
  query: string
  type: 'all' | TransactionType
  category1: string | null
  category2: string | null
  payment1: string | null
  payment2: string | null
  /** 작성자(내역의 작성자 칩). null이면 전체 */
  createdBy: string | null
}

export const EMPTY_TRANSACTION_FILTER: TransactionFilter = {
  query: '',
  type: 'all',
  category1: null,
  category2: null,
  payment1: null,
  payment2: null,
  createdBy: null,
}

/** 필터 시트에서 고르는 항목(종류·카테고리·결제수단)이 몇 개 켜졌는지. 검색어·작성자는 세지 않는다 */
export function countActiveSheetFilters(filter: TransactionFilter): number {
  return [filter.type !== 'all', filter.category1 !== null, filter.payment1 !== null].filter(
    Boolean
  ).length
}

function normalize(value: string | undefined): string {
  return (value ?? '').toLowerCase().trim()
}

function matchesQuery(tx: Transaction, query: string): boolean {
  const text = normalize(
    [
      getTransactionTitle(tx),
      tx.description,
      tx.memo,
      tx.category1,
      tx.category2,
      tx.paymentMethod1,
      tx.paymentMethod2,
    ]
      .filter(Boolean)
      .join(' ')
  )
  return text.includes(query)
}

export function matchesTransactionFilter(tx: Transaction, filter: TransactionFilter): boolean {
  if (filter.type !== 'all' && tx.type !== filter.type) return false
  if (filter.createdBy !== null && tx.createdBy !== filter.createdBy) return false
  if (filter.category1 !== null && tx.category1 !== filter.category1) return false
  if (filter.category2 !== null && tx.category2 !== filter.category2) return false
  if (filter.payment1 !== null && tx.paymentMethod1 !== filter.payment1) return false
  if (filter.payment2 !== null && tx.paymentMethod2 !== filter.payment2) return false
  const query = normalize(filter.query)
  return query === '' || matchesQuery(tx, query)
}

/** 조건에 맞는 거래만, 날짜 내림차순(같은 날은 작성 시각 내림차순). 원본은 바꾸지 않는다 */
export function filterTransactions(
  transactions: readonly Transaction[],
  filter: TransactionFilter
): Transaction[] {
  return transactions
    .filter((tx) => matchesTransactionFilter(tx, filter))
    .sort((a, b) => {
      const byDate = b.date.getTime() - a.date.getTime()
      if (byDate !== 0) return byDate
      return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
    })
}

export interface TransactionTotals {
  /** 건수(금액을 읽을 수 없는 거래 포함) */
  count: number
  income: number
  expense: number
  /** 금액을 읽을 수 없어 합계에서 뺀 거래 수 */
  unreadableCount: number
}

export function sumTransactions(transactions: readonly Transaction[]): TransactionTotals {
  let income = 0
  let expense = 0
  let unreadableCount = 0
  for (const tx of transactions) {
    if (!isReadableAmount(tx.amount)) unreadableCount += 1
    else if (tx.type === 'income') income += tx.amount
    else expense += tx.amount
  }
  return { count: transactions.length, income, expense, unreadableCount }
}

export interface HighlightSegment {
  text: string
  match: boolean
}

/** 검색어와 맞는 부분을 표시하려고 글자를 나눈다. 검색어가 비면 통째로 한 조각 */
export function splitByQuery(text: string, query: string): HighlightSegment[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [{ text, match: false }]
  const lower = text.toLowerCase()
  const segments: HighlightSegment[] = []
  let cursor = 0
  while (cursor < text.length) {
    const found = lower.indexOf(needle, cursor)
    if (found === -1) break
    if (found > cursor) segments.push({ text: text.slice(cursor, found), match: false })
    segments.push({ text: text.slice(found, found + needle.length), match: true })
    cursor = found + needle.length
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false })
  return segments.length > 0 ? segments : [{ text, match: false }]
}
