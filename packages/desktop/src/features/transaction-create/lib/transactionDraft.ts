import { formatDateString } from '@vibe/core/lib/utils/format'
import type { LedgerCategories, Member, Transaction, TransactionType } from '@vibe/core/types'

/** 금액 상한(원). 키패드·입력 칸 모두 이 값을 넘길 수 없다 */
export const MAX_AMOUNT = 9_999_999_999

export interface TransactionDraft {
  type: TransactionType
  amount: number
  /** yyyy-MM-dd */
  date: string
  category1: string
  category2: string
  paymentMethod1: string
  paymentMethod2: string
  description: string
  memo: string
}

export interface DraftErrors {
  amount?: string
  date?: string
  category?: string
}

/** 입력 칸의 글자에서 숫자만 뽑아 금액으로 바꾼다. 상한을 넘으면 직전 값을 유지한다 */
export function parseAmountInput(raw: string, previous: number): number {
  const digits = raw.replace(/[^0-9]/g, '')
  if (!digits) return 0
  // 자릿수가 많으면 parseInt 정밀도와 상관없이 상한 초과이므로 먼저 거른다
  if (digits.replace(/^0+/, '').length > String(MAX_AMOUNT).length) return previous
  const value = parseInt(digits, 10)
  return value > MAX_AMOUNT ? previous : value
}

export function createEmptyDraft(
  date: Date,
  payment?: { paymentMethod1: string; paymentMethod2: string }
): TransactionDraft {
  return {
    type: 'expense',
    amount: 0,
    date: formatDateString(date),
    category1: '',
    category2: '',
    paymentMethod1: payment?.paymentMethod1 ?? '',
    paymentMethod2: payment?.paymentMethod2 ?? '',
    description: '',
    memo: '',
  }
}

export function draftFromTransaction(tx: Transaction): TransactionDraft {
  return {
    type: tx.type,
    amount: tx.amount,
    date: formatDateString(tx.date),
    category1: tx.category1,
    category2: tx.category2,
    paymentMethod1: tx.paymentMethod1 ?? '',
    paymentMethod2: tx.paymentMethod2 ?? '',
    description: tx.description ?? '',
    memo: tx.memo ?? '',
  }
}

/** yyyy-MM-dd를 로컬 날짜로 바꾼다. 달력에 없는 날짜(2월 30일 등)는 null */
export function parseDateString(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (year < 2000 || year > 2100) return null
  const date = new Date(year, month - 1, day, 12)
  const valid =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  return valid ? date : null
}

/** 기준 값(initial)과 비교해 바뀐 것이 있는지. 내역·메모는 앞뒤 공백을 무시한다 */
export function isDraftDirty(initial: TransactionDraft, current: TransactionDraft): boolean {
  const keys = Object.keys(initial) as (keyof TransactionDraft)[]
  return keys.some((key) => {
    const a = initial[key]
    const b = current[key]
    return typeof a === 'string' && typeof b === 'string' ? a.trim() !== b.trim() : a !== b
  })
}

/** 필수 항목은 금액·날짜·카테고리(대분류와 소분류 모두)뿐이다. 내역은 오류가 없다 */
export function validateDraft(draft: TransactionDraft): DraftErrors {
  const errors: DraftErrors = {}
  if (!(draft.amount >= 1)) errors.amount = '금액을 입력해 주세요'
  if (!parseDateString(draft.date)) errors.date = '날짜를 확인해 주세요'
  if (!draft.category1 || !draft.category2) errors.category = '카테고리를 선택해 주세요'
  return errors
}

export type TransactionSavePayload = Omit<
  Transaction,
  'id' | 'createdAt' | 'createdBy' | 'updatedBy'
>

/**
 * 저장할 값. 비운 결제수단·메모는 ''로 보내 수정 시 기존 값이 지워지게 한다(undefined면 건드리지 않음).
 * 수정에서 날짜를 바꾸지 않았다면 원래 Date를 그대로 써서 시각이 바뀌지 않게 한다
 */
export function buildSavePayload(
  draft: TransactionDraft,
  ledgerId: string,
  original?: Transaction
): TransactionSavePayload {
  const unchangedDate = original && formatDateString(original.date) === draft.date
  const date = unchangedDate ? original.date : (parseDateString(draft.date) as Date)
  const isExpense = draft.type === 'expense'
  return {
    ledgerId,
    type: draft.type,
    amount: draft.amount,
    date,
    category1: draft.category1,
    category2: draft.category2,
    paymentMethod1: isExpense ? draft.paymentMethod1 : '',
    paymentMethod2: isExpense ? draft.paymentMethod2 : '',
    description: draft.description.trim(),
    memo: draft.memo.trim(),
  }
}

/** 소분류까지 고른 카테고리인지(해당 종류의 카테고리 목록에 있는지) */
export function hasCategory(
  categories: LedgerCategories,
  type: TransactionType,
  category1: string,
  category2: string
): boolean {
  return !!categories[type][category1]?.includes(category2)
}

// 최근 쓴 항목은 이름 문자열만 기기에 저장한다(복호화된 금액·내역·메모는 저장하지 않는다)
const SEP = '|'

export interface CategoryChoice {
  type: TransactionType
  category1: string
  category2: string
}

export function encodeCategoryChoice(choice: CategoryChoice): string {
  return [choice.type, choice.category1, choice.category2].join(SEP)
}

export function decodeCategoryChoice(value: string): CategoryChoice | null {
  const [type, category1, category2, ...rest] = value.split(SEP)
  if (rest.length > 0 || (type !== 'income' && type !== 'expense')) return null
  if (!category1 || !category2) return null
  return { type, category1, category2 }
}

/** 최근 목록에서 지금 종류에 속하고 아직 카테고리에 남아 있는 것만 최대 limit개 */
export function resolveRecentCategories(
  recent: string[],
  type: TransactionType,
  categories: LedgerCategories,
  limit = 3
): CategoryChoice[] {
  return recent
    .map(decodeCategoryChoice)
    .filter(
      (c): c is CategoryChoice =>
        c !== null && c.type === type && hasCategory(categories, c.type, c.category1, c.category2)
    )
    .slice(0, limit)
}

export interface PaymentChoice {
  paymentMethod1: string
  paymentMethod2: string
}

export function encodePaymentChoice(choice: PaymentChoice): string {
  return [choice.paymentMethod1, choice.paymentMethod2].join(SEP)
}

export function decodePaymentChoice(value: string): PaymentChoice | null {
  const [paymentMethod1, paymentMethod2 = '', ...rest] = value.split(SEP)
  if (rest.length > 0 || !paymentMethod1) return null
  return { paymentMethod1, paymentMethod2 }
}

/** 마지막으로 쓴 결제수단 중 아직 남아 있는 것. 세부가 사라졌으면 대분류만 쓴다 */
export function resolveLastPayment(
  recent: string[],
  categories: LedgerCategories
): PaymentChoice | undefined {
  for (const value of recent) {
    const choice = decodePaymentChoice(value)
    if (!choice) continue
    const subs = categories.payment[choice.paymentMethod1]
    if (!subs) continue
    return {
      paymentMethod1: choice.paymentMethod1,
      paymentMethod2: subs.includes(choice.paymentMethod2) ? choice.paymentMethod2 : '',
    }
  }
  return undefined
}

/** 거래 ID({YYYY-MM}_{id})에서 월을 읽는다. 형식이 다르면 null */
export function parseMonthFromTransactionId(
  transactionId: string
): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})_/.exec(transactionId)
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year: Number(match[1]), month }
}

/** 멤버 이름. 가계부 멤버 목록에서 못 찾으면 "멤버" */
export function resolveMemberName(members: Member[] | undefined, userId: string | undefined) {
  if (!userId) return '멤버'
  return members?.find((m) => m.userId === userId)?.name?.trim() || '멤버'
}

/** 수정 드로어 하단 한 줄. 마지막 수정자가 없으면 작성자만 보인다 */
export function buildRecordMeta(
  tx: Pick<Transaction, 'createdBy' | 'createdAt' | 'updatedBy'>,
  members: Member[] | undefined
): string {
  const author = resolveMemberName(members, tx.createdBy)
  const created = formatDateString(tx.createdAt, 'M월 d일')
  const base = `${author} 작성 · ${created}`
  return tx.updatedBy ? `${base} · 마지막 수정 ${resolveMemberName(members, tx.updatedBy)}` : base
}
