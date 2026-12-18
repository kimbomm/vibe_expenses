import { describe, it, expect, vi } from 'vitest'
import {
  MAX_ASSET_BALANCE,
  balanceLabelOf,
  buildCreatePayload,
  buildUpdatePayload,
  createEmptyAssetDraft,
  draftFromAsset,
  isAssetDraftDirty,
  isLiabilityDraft,
  validateAssetDraft,
} from '../../packages/desktop/src/features/asset-create/lib/assetDraft'
import type { Asset } from '@vibe/core/types'

vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))

// PC 자산 폼에만 필요한 로직(모바일이 core에 같은 로직을 만들면 core로 옮긴다)
const asset: Asset = {
  id: 'a1',
  ledgerId: 'l1',
  name: '신한 입출금',
  category1: '예금',
  category2: '입출금',
  balance: 8_200_000,
  currency: 'KRW',
  memo: '생활비',
  isActive: true,
  createdAt: new Date('2026-12-01T00:00:00'),
  updatedAt: new Date('2026-12-02T00:00:00'),
  createdBy: 'u1',
}

describe('PC 자산 폼 검증', () => {
  it('이름·종류·잔액만 있으면 통과한다(메모 없음)', () => {
    expect(
      validateAssetDraft({
        ...createEmptyAssetDraft(),
        name: '지갑',
        category1: '현금',
        category2: '지갑',
      })
    ).toEqual({})
  })

  it('이름·종류가 비면 오류 문구를 돌려준다', () => {
    const errors = validateAssetDraft({ ...createEmptyAssetDraft(), name: '  ' })
    expect(errors.name).toBe('이름을 입력해 주세요')
    expect(errors.category).toBe('종류를 골라 주세요')
  })

  it('소분류만 비어도 종류 오류', () => {
    expect(
      validateAssetDraft({ ...createEmptyAssetDraft(), name: 'a', category1: '예금' }).category
    ).toBeTruthy()
  })

  it('음수 잔액과 최대 금액 초과는 막는다', () => {
    const base = { ...createEmptyAssetDraft(), name: 'a', category1: '예금', category2: '적금' }
    expect(validateAssetDraft({ ...base, balance: -1 }).balance).toBeTruthy()
    expect(validateAssetDraft({ ...base, balance: MAX_ASSET_BALANCE + 1 }).balance).toBeTruthy()
    expect(validateAssetDraft({ ...base, balance: MAX_ASSET_BALANCE }).balance).toBeUndefined()
    expect(validateAssetDraft({ ...base, balance: 0 }).balance).toBeUndefined()
  })
})

describe('PC 자산 폼 초안·저장 값', () => {
  it('음수로 저장된 옛 잔액은 입력 칸에서 절댓값이다', () => {
    expect(draftFromAsset({ ...asset, balance: -500 }).balance).toBe(500)
  })

  it('변경 감지: 같은 값이면 dirty가 아니다', () => {
    const draft = draftFromAsset(asset)
    expect(isAssetDraftDirty(draft, { ...draft })).toBe(false)
    expect(isAssetDraftDirty(draft, { ...draft, memo: '다름' })).toBe(true)
  })

  it('추가: 이름·메모는 다듬고 빈 메모는 넣지 않는다', () => {
    const payload = buildCreatePayload(
      { name: ' 비상금 ', category1: '예금', category2: '적금', balance: 5, memo: '  ' },
      'l1'
    )
    expect(payload).toEqual({
      ledgerId: 'l1',
      name: '비상금',
      category1: '예금',
      category2: '적금',
      balance: 5,
      memo: undefined,
      isActive: true,
    })
  })

  it('수정: 잔액을 건드리지 않았으면 잔액 키를 보내지 않는다(옛 음수 잔액 보호)', () => {
    const legacy = { ...asset, balance: -700 }
    const draft = { ...draftFromAsset(legacy), name: '이름만 변경' }
    expect(buildUpdatePayload(draft, legacy)).not.toHaveProperty('balance')
    expect(buildUpdatePayload({ ...draft, balance: 900 }, legacy).balance).toBe(900)
  })

  it('수정: 메모를 지우면 빈 문자열로 보낸다(스토어가 변경으로 본다)', () => {
    expect(buildUpdatePayload({ ...draftFromAsset(asset), memo: '' }, asset).memo).toBe('')
  })
})

describe('부채 판별·라벨', () => {
  it('기본 부채 대분류면 "남은 금액"', () => {
    const draft = { ...createEmptyAssetDraft(), category1: '부채', category2: '대출' }
    expect(isLiabilityDraft(draft)).toBe(true)
    expect(balanceLabelOf(true)).toBe('남은 금액')
    expect(isLiabilityDraft({ ...draft, category1: '예금' })).toBe(false)
    expect(balanceLabelOf(false)).toBe('잔액')
  })

  it('종류를 아직 안 골랐으면 부채가 아니다', () => {
    expect(isLiabilityDraft(createEmptyAssetDraft())).toBe(false)
  })
})
