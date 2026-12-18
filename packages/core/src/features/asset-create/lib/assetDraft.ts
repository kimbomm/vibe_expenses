import type { Asset } from '../../../entities/asset/model/types'
import { readableAssetText } from '../../../entities/asset/lib/assetHistory'
import { MAX_TRANSACTION_AMOUNT } from '../../../lib/utils/amountInput'
import { isReadableAmount } from '../../../lib/utils/amount'

/**
 * 자산 입력 폼의 작성 중인 값(초안)과 그에 대한 순수 로직. 모바일 시트와 PC 모달이 함께 쓴다.
 * 이름·잔액·메모는 저장할 때 store가 암호화한다(여기서는 평문만 다룬다).
 */
export interface AssetDraft {
  name: string
  category1: string
  category2: string
  /** 0 이상의 정수(원). 음수는 입력할 수 없다 */
  balance: number
  /** 선택 항목 */
  memo: string
}

/** 잔액 최대값(원). 거래 한 건의 최대 금액과 같다 */
export const MAX_ASSET_BALANCE = MAX_TRANSACTION_AMOUNT

/** 새 자산의 초안 */
export function createEmptyAssetDraft(): AssetDraft {
  return { name: '', category1: '', category2: '', balance: 0, memo: '' }
}

/**
 * 기존 자산(수정)으로 초안을 만든다. 옛 데이터에 음수 잔액이 있어도 부호를 떼어 보여 준다
 * (자산 화면은 부채 여부를 종류로 판단하고 금액은 절댓값으로 다룬다).
 * 복호화되지 못한 이름·메모(암호문)는 빈 칸으로 둔다(D4). 이름은 필수라 새로 입력해야 저장된다.
 * 읽을 수 없는 잔액(NaN)도 빈 칸(0)으로 두고, 새 금액을 입력했을 때만 저장한다(draftToAssetUpdate)
 */
export function draftFromAsset(asset: Asset): AssetDraft {
  return {
    name: readableAssetText(asset.name),
    category1: asset.category1,
    category2: asset.category2,
    balance: isReadableAmount(asset.balance)
      ? Math.min(Math.abs(asset.balance), MAX_ASSET_BALANCE)
      : 0,
    memo: readableAssetText(asset.memo),
  }
}

/** 처음 값과 달라졌는지. 닫을 때 "작성 중인 내용을 버릴까요?"를 물을지 정한다 */
export function isAssetDraftDirty(initial: AssetDraft, current: AssetDraft): boolean {
  return (
    initial.name.trim() !== current.name.trim() ||
    initial.category1 !== current.category1 ||
    initial.category2 !== current.category2 ||
    initial.balance !== current.balance ||
    initial.memo.trim() !== current.memo.trim()
  )
}

export interface AssetDraftErrors {
  name?: string
  category?: string
  balance?: string
}

/** 저장을 눌렀을 때 문구를 보일 항목. 메모는 오류가 없다 */
export function validateAssetDraft(draft: AssetDraft): AssetDraftErrors {
  const errors: AssetDraftErrors = {}
  if (!draft.name.trim()) errors.name = '이름을 입력해 주세요'
  if (!draft.category1 || !draft.category2) errors.category = '종류를 골라 주세요'
  if (!Number.isFinite(draft.balance) || draft.balance < 0) {
    errors.balance = '0원 이상으로 입력해 주세요'
  } else if (draft.balance > MAX_ASSET_BALANCE) {
    errors.balance = '최대 금액을 넘었어요'
  }
  return errors
}

export function hasAssetDraftErrors(errors: AssetDraftErrors): boolean {
  return Object.keys(errors).length > 0
}

/** 부채 종류면 "남은 금액", 아니면 "잔액" */
export function assetBalanceLabel(isLiability: boolean): string {
  return isLiability ? '남은 금액' : '잔액'
}

/** 부채 종류에서 라벨 아래에 붙는 도움말 한 줄 */
export const LIABILITY_BALANCE_HINT = '아직 갚지 않은 금액을 입력해요'

/** 새 자산으로 저장할 값(addAsset). 이름·메모는 앞뒤 공백을 지운다 */
export function draftToNewAsset(ledgerId: string, draft: AssetDraft) {
  return {
    ledgerId,
    name: draft.name.trim(),
    category1: draft.category1,
    category2: draft.category2,
    balance: draft.balance,
    memo: draft.memo.trim() || undefined,
    isActive: true,
  }
}

/**
 * 수정할 값(updateAsset). 이름·종류·메모는 그대로 넘기고(store가 바뀐 필드만 골라 저장한다),
 * 잔액은 현재 값과 **절댓값이 같으면 넘기지 않는다** — 옛 데이터의 음수 잔액을 부호만 달리 저장해
 * 변동 이력이 생기는 것을 막는다. 금액이 바뀌면 입력한 양수 그대로 저장한다.
 * 저장된 메모가 복호화되지 못했고(암호문) 사용자가 메모 칸을 비운 채면 memo를 넘기지 않아
 * 원래 값을 지우지 않는다(메모를 새로 쓰면 그 값으로 덮는다). 이름은 검증에서 비어 있을 수 없다.
 * 저장된 잔액을 읽을 수 없으면(복호화 실패) 사용자가 0보다 큰 금액을 입력했을 때만 잔액을 넘긴다.
 * 빈 칸(0) 그대로 저장하면 원래 값을 0으로 덮어쓰지 않는다(한계: 이 경우 0원으로는 바꿀 수 없다).
 */
export function draftToAssetUpdate(asset: Asset, draft: AssetDraft) {
  const updates: {
    name: string
    category1: string
    category2: string
    memo?: string
    balance?: number
  } = {
    name: draft.name.trim(),
    category1: draft.category1,
    category2: draft.category2,
    memo: draft.memo.trim(),
  }
  if (!isReadableAmount(asset.balance)) {
    if (draft.balance > 0) updates.balance = draft.balance
  } else if (Math.abs(asset.balance) !== draft.balance) {
    updates.balance = draft.balance
  }
  if (asset.memo && !readableAssetText(asset.memo) && !draft.memo.trim()) delete updates.memo
  return updates
}
