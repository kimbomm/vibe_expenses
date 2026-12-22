import type { Transaction, TransactionType } from '../../entities/transaction/model/types'
import { isReadableAmount } from './amount'

/**
 * 거래 입력 폼의 작성 중인 값(초안)과 그에 대한 순수 로직. 모바일 시트와 PC 드로어가 함께 쓴다.
 * 날짜는 `yyyy-MM-dd` 문자열(시간대 이동 없이 로컬 날짜 그대로)로 둔다.
 */
export interface TransactionDraft {
  type: TransactionType
  amount: number
  /** yyyy-MM-dd */
  date: string
  category1: string
  category2: string
  paymentMethod1: string
  paymentMethod2: string
  /** 필수. 공백만 있으면 비어 있는 것으로 본다(내역이 빈 기존 거래는 화면에 소분류 이름이 보인다) */
  description: string
  memo: string
}

export type TransactionDraftInput = Omit<
  Transaction,
  'id' | 'createdAt' | 'createdBy' | 'updatedBy'
>

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Date → yyyy-MM-dd (로컬 날짜) */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** yyyy-MM-dd → 로컬 정오의 Date(시간대 때문에 날짜가 하루 밀리지 않도록). 잘못된 값이면 null */
export function fromDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) return null
  const [, y, m, d] = match
  const date = new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0, 0)
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(m) - 1) return null
  if (date.getDate() !== Number(d)) return null
  return date
}

/** 새 거래의 초안. 날짜는 오늘(또는 지정일), 결제수단은 마지막에 쓴 값을 미리 채운다 */
export function createEmptyDraft(options?: {
  date?: Date
  type?: TransactionType
  paymentMethod1?: string
}): TransactionDraft {
  return {
    type: options?.type ?? 'expense',
    amount: 0,
    date: toDateKey(options?.date ?? new Date()),
    category1: '',
    category2: '',
    paymentMethod1: options?.paymentMethod1 ?? '',
    paymentMethod2: '',
    description: '',
    memo: '',
  }
}

/** 내역이 빈 기존 거래를 열 때 소분류 이름을 미리 채웠다는 안내(입력 칸 아래) */
export const PREFILLED_DESCRIPTION_HINT = '내역이 비어 있어 소분류 이름을 넣어 뒀어요. 바꿔도 돼요'

/** 기존 거래의 내역이 비어 있어 수정·복사 시트에서 소분류 이름으로 미리 채울지 */
export function hasEmptyDescription(tx: Pick<Transaction, 'description'>): boolean {
  return !tx.description?.trim()
}

/**
 * 소분류 이름으로 미리 채운 내역을 사용자가 손대지 않았다면(현재 내역 === 미리 채운 값),
 * 카테고리를 바꿀 때 내역도 새 소분류 이름으로 따라간다. 직접 고쳤다면 내역을 건드리지 않고
 * 안내도 더 보이지 않는다(prefilled를 null로). 새 소분류가 아직 없으면(대분류만 바꿈) 그대로 둔다.
 */
export function retargetPrefilledDescription(
  description: string,
  prefilled: string | null,
  nextCategory2: string
): { description: string; prefilled: string | null } {
  if (prefilled === null) return { description, prefilled }
  if (description !== prefilled) return { description, prefilled: null }
  if (!nextCategory2) return { description, prefilled }
  return { description: nextCategory2, prefilled: nextCategory2 }
}

/**
 * 기존 거래(수정) 또는 복사 원본으로 초안을 만든다. 내역이 비어 있으면(내역이 필수가 되기 전 거래)
 * 소분류 이름을 입력값으로 채운다. 처음 값(baseline)도 이 초안이라 열기만 해도 "바뀜"이 되지 않는다.
 * 복사는 날짜를 바꿔 넘길 수 있다.
 * 금액을 읽을 수 없으면(복호화 실패, NaN) 금액 칸을 비워(0) 둔다. 검증에서 1원 이상이어야 하므로
 * 사용자가 금액을 새로 입력해야만 저장되고, 읽을 수 없는 값이 0으로 덮어써지지 않는다
 */
export function draftFromTransaction(tx: Transaction, dateOverride?: Date): TransactionDraft {
  return {
    type: tx.type,
    amount: isReadableAmount(tx.amount) ? tx.amount : 0,
    date: toDateKey(dateOverride ?? tx.date),
    category1: tx.category1,
    category2: tx.category2,
    paymentMethod1: tx.paymentMethod1 ?? '',
    paymentMethod2: tx.paymentMethod2 ?? '',
    description: hasEmptyDescription(tx) ? tx.category2 : (tx.description ?? ''),
    memo: tx.memo ?? '',
  }
}

/** PC "저장 후 계속 입력"의 다음 초안. 날짜·카테고리·결제수단만 남기고 금액·내역·메모를 비운다 */
export function nextEntryDraft(draft: TransactionDraft): TransactionDraft {
  return { ...draft, amount: 0, description: '', memo: '' }
}

/** 처음 값과 달라졌는지. 닫을 때 "작성 중인 내용을 버릴까요?"를 물을지 정한다 */
export function isDraftDirty(initial: TransactionDraft, current: TransactionDraft): boolean {
  const keys = Object.keys(initial) as Array<keyof TransactionDraft>
  return keys.some((key) => {
    const a = initial[key]
    const b = current[key]
    return typeof a === 'string' && typeof b === 'string' ? a.trim() !== b.trim() : a !== b
  })
}

export interface TransactionDraftErrors {
  amount?: string
  category?: string
  date?: string
  description?: string
}

/** 저장을 눌렀을 때 문구를 보일 항목. 메모는 오류가 없다 */
export function validateDraft(draft: TransactionDraft): TransactionDraftErrors {
  const errors: TransactionDraftErrors = {}
  if (!(draft.amount >= 1)) errors.amount = '금액을 입력해 주세요'
  if (!draft.category1 || !draft.category2) errors.category = '카테고리를 선택해 주세요'
  if (!fromDateKey(draft.date)) errors.date = '날짜를 확인해 주세요'
  if (!draft.description.trim()) errors.description = '내역을 입력해 주세요'
  return errors
}

export function hasDraftErrors(errors: TransactionDraftErrors): boolean {
  return Object.keys(errors).length > 0
}

/** 저장할 값. 수입이면 결제수단을 비우고, 내역·메모는 앞뒤 공백을 지운다 */
export function draftToTransactionInput(
  ledgerId: string,
  draft: TransactionDraft
): TransactionDraftInput {
  const date = fromDateKey(draft.date)
  if (!date) throw new Error('날짜 형식이 올바르지 않습니다')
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

/** 목록·검색·통계에서 제목 자리에 보일 문구. 내역이 비면 소분류 이름(CEO 결정) */
export function getTransactionTitle(tx: Pick<Transaction, 'description' | 'category2'>): string {
  const description = tx.description?.trim()
  return description ? description : tx.category2
}

const RECENT_CATEGORY_SEPARATOR = '\u001f'

/**
 * 최근 쓴 카테고리 칩의 저장 형식. `useRecentChoices(ledgerId, 'category')`에는 이름 문자열 하나만
 * 저장되므로 대분류와 소분류를 구분자로 묶는다(이름만 저장, 금액·내역은 저장하지 않음).
 */
export function encodeRecentCategory(category1: string, category2: string): string {
  return `${category1}${RECENT_CATEGORY_SEPARATOR}${category2}`
}

export function decodeRecentCategory(
  value: string
): { category1: string; category2: string } | null {
  const [category1, category2, ...rest] = value.split(RECENT_CATEGORY_SEPARATOR)
  if (!category1 || !category2 || rest.length > 0) return null
  return { category1, category2 }
}
