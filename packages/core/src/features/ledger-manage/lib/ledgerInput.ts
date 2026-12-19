import type { Ledger, MemberRole } from '../../../types'

/** 통화는 KRW 고정이다. 폼에 통화 입력이 없다(PR-9, ledgers.md) */
export const LEDGER_CURRENCY = 'KRW'

export const LEDGER_NAME_MAX_LENGTH = 50
export const LEDGER_DESCRIPTION_MAX_LENGTH = 200

export type LedgerInput = Pick<Ledger, 'name' | 'description' | 'currency'>

export interface LedgerFormValues {
  name: string
  description?: string
}

export interface LedgerFormErrors {
  name?: string
  description?: string
}

/** 이름 필수, 설명 선택. 오류가 없으면 빈 객체 */
export function validateLedgerForm(values: LedgerFormValues): LedgerFormErrors {
  const errors: LedgerFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = '이름을 입력해 주세요'
  else if (name.length > LEDGER_NAME_MAX_LENGTH) {
    errors.name = `이름은 ${LEDGER_NAME_MAX_LENGTH}자까지 쓸 수 있어요`
  }
  if ((values.description ?? '').trim().length > LEDGER_DESCRIPTION_MAX_LENGTH) {
    errors.description = `설명은 ${LEDGER_DESCRIPTION_MAX_LENGTH}자까지 쓸 수 있어요`
  }
  return errors
}

/**
 * 폼 값을 저장 입력으로 바꾼다. 통화는 항상 KRW, 빈 설명은 ''(updateDoc은 undefined를 거부하고,
 * 설명을 지우는 수정도 ''로 저장해야 한다)
 */
export function buildLedgerInput(values: LedgerFormValues): LedgerInput & { description: string } {
  return {
    name: values.name.trim(),
    description: (values.description ?? '').trim(),
    currency: LEDGER_CURRENCY,
  }
}

export interface LedgerRowPermission {
  /** 이름·설명 수정, 삭제 진입점 노출. owner만 */
  canManage: boolean
}

/** 가계부 관리 권한: ownerId 기준(firestore.rules의 isLedgerOwner와 같다) */
export function getLedgerRowPermission(
  ledger: Pick<Ledger, 'ownerId'>,
  userId: string | undefined
): LedgerRowPermission {
  return { canManage: !!userId && ledger.ownerId === userId }
}

export function findMyRole(
  ledger: Pick<Ledger, 'members'>,
  userId: string | undefined
): MemberRole | null {
  if (!userId) return null
  return ledger.members.find((m) => m.userId === userId)?.role ?? null
}
