import { MAX_TRANSACTION_AMOUNT } from '@vibe/core/lib/utils/amountInput'
import { isLiabilityCategory } from '@vibe/core/lib/utils/asset'
import type { Asset, CategoryMap } from '@vibe/core/types'

/**
 * PC 자산 폼의 순수 로직(검증·초안·변경 감지·저장 값). 화면과 무관하다.
 * 모바일이 core에 같은 로직을 만들면 이 파일을 core 것으로 바꾼다(검증·부채 판별은 core 공통 대상).
 */

/** 자산 한 건의 최대 잔액(원). 거래 한 건 최대 금액과 같다 */
export const MAX_ASSET_BALANCE = MAX_TRANSACTION_AMOUNT

export interface AssetDraft {
  name: string
  category1: string
  category2: string
  /** 항상 0 이상의 정수(원). 부채도 양수로 저장하고 "남은 금액"으로 읽는다 */
  balance: number
  memo: string
}

export interface AssetDraftErrors {
  name?: string
  category?: string
  balance?: string
}

export function createEmptyAssetDraft(): AssetDraft {
  return { name: '', category1: '', category2: '', balance: 0, memo: '' }
}

/** 기존 자산 값으로 채운 초안. 옛 데이터에 음수 잔액이 있어도 입력 칸은 절댓값(화면 표시와 같다) */
export function draftFromAsset(asset: Asset): AssetDraft {
  return {
    name: asset.name,
    category1: asset.category1,
    category2: asset.category2,
    balance: Math.min(Math.abs(Math.floor(asset.balance || 0)), MAX_ASSET_BALANCE),
    memo: asset.memo ?? '',
  }
}

export function validateAssetDraft(draft: AssetDraft): AssetDraftErrors {
  const errors: AssetDraftErrors = {}
  if (!draft.name.trim()) errors.name = '이름을 입력해 주세요'
  if (!draft.category1 || !draft.category2) errors.category = '종류를 골라 주세요'
  if (!Number.isFinite(draft.balance) || draft.balance < 0 || draft.balance > MAX_ASSET_BALANCE) {
    errors.balance = '잔액은 0원 이상 9,999,999,999원 이하로 입력해 주세요'
  }
  return errors
}

export function isAssetDraftDirty(baseline: AssetDraft, current: AssetDraft): boolean {
  return (
    baseline.name !== current.name ||
    baseline.category1 !== current.category1 ||
    baseline.category2 !== current.category2 ||
    baseline.balance !== current.balance ||
    baseline.memo !== current.memo
  )
}

/** 종류가 부채이면 잔액 칸 이름이 "남은 금액"이 된다 */
export function isLiabilityDraft(draft: AssetDraft, assetCategories?: CategoryMap): boolean {
  return !!draft.category1 && isLiabilityCategory(draft.category1, assetCategories)
}

export function balanceLabelOf(liability: boolean): string {
  return liability ? '남은 금액' : '잔액'
}

/** 추가: 스토어 addAsset에 넘길 값(이름·잔액·메모는 스토어가 암호화한다) */
export function buildCreatePayload(draft: AssetDraft, ledgerId: string) {
  const memo = draft.memo.trim()
  return {
    ledgerId,
    name: draft.name.trim(),
    category1: draft.category1,
    category2: draft.category2,
    balance: draft.balance,
    memo: memo || undefined,
    isActive: true,
  }
}

/**
 * 수정: 스토어 updateAsset에 넘길 값. 바뀐 필드만 저장하는 건 스토어(pickChangedAssetFields)가 하지만,
 * 잔액은 사용자가 건드리지 않았으면 아예 넣지 않는다. 옛 데이터의 음수 잔액이 절댓값으로 덮이는 것을 막는다.
 */
export function buildUpdatePayload(draft: AssetDraft, original: Asset) {
  const payload: Partial<Pick<Asset, 'name' | 'category1' | 'category2' | 'balance' | 'memo'>> = {
    name: draft.name.trim(),
    category1: draft.category1,
    category2: draft.category2,
    memo: draft.memo.trim(),
  }
  if (draft.balance !== draftFromAsset(original).balance) payload.balance = draft.balance
  return payload
}
