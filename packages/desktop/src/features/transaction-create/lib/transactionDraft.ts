import {
  decodeRecentCategory,
  draftToTransactionInput,
  toDateKey,
} from '@vibe/core/lib/utils/transactionDraft'
import type { TransactionDraft, TransactionDraftInput } from '@vibe/core/lib/utils/transactionDraft'
import { formatDateString } from '@vibe/core/lib/utils/format'
import type { LedgerCategories, Transaction, TransactionType } from '@vibe/core/types'

// 금액 파싱·검증·초안·변경 감지·저장 값은 core의 공통 로직(lib/utils/transactionDraft, amountInput)을 쓴다.
// 이 파일에는 PC 드로어에만 필요한 것만 둔다.

/** 소분류까지 고른 카테고리인지(해당 종류의 카테고리 목록에 있는지) */
export function hasCategory(
  categories: LedgerCategories,
  type: TransactionType,
  category1: string,
  category2: string
): boolean {
  return !!categories[type][category1]?.includes(category2)
}

/**
 * 저장할 값. core의 draftToTransactionInput에 더해, 수정에서 날짜를 바꾸지 않았다면
 * 원래 Date를 그대로 써서 시각이 바뀌지 않게 한다. 비운 결제수단·메모는 ''로 보내 기존 값이 지워진다
 */
export function buildSavePayload(
  draft: TransactionDraft,
  ledgerId: string,
  original?: Transaction
): TransactionDraftInput {
  const payload = draftToTransactionInput(ledgerId, draft)
  if (original && toDateKey(original.date) === draft.date) payload.date = original.date
  return payload
}

export interface CategoryChoice {
  category1: string
  category2: string
}

/** 최근 목록(core 저장 형식)에서 지금 종류에 있는 카테고리만 최대 limit개 */
export function resolveRecentCategories(
  recent: string[],
  type: TransactionType,
  categories: LedgerCategories,
  limit = 3
): CategoryChoice[] {
  return recent
    .map(decodeRecentCategory)
    .filter(
      (c): c is CategoryChoice =>
        c !== null && hasCategory(categories, type, c.category1, c.category2)
    )
    .slice(0, limit)
}

/** 마지막으로 쓴 결제수단(이름만 저장, 모바일과 같음). 아직 카테고리에 남아 있어야 한다 */
export function resolveLastPayment(recent: string[], categories: LedgerCategories): string {
  const last = recent[0]
  return last && categories.payment[last] ? last : ''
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

/** 수정 드로어 하단 한 줄. 마지막 수정자가 없으면 작성자만 보인다. nameOf는 useLedgerMemberName */
export function buildRecordMeta(
  tx: Pick<Transaction, 'createdBy' | 'createdAt' | 'updatedBy'>,
  nameOf: (userId: string | undefined | null) => string
): string {
  const base = `${nameOf(tx.createdBy)} 작성 · ${formatDateString(tx.createdAt, 'M월 d일')}`
  return tx.updatedBy ? `${base} · 마지막 수정 ${nameOf(tx.updatedBy)}` : base
}

/** 복사해서 새로 입력할 초안. 날짜만 오늘로 바꾸고 나머지 값은 그대로 둔다 */
export function toCopyDraft(draft: TransactionDraft, today: Date = new Date()): TransactionDraft {
  return { ...draft, date: toDateKey(today) }
}
