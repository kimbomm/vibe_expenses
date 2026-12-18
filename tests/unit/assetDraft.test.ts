import { describe, expect, it } from 'vitest'
import {
  MAX_ASSET_BALANCE,
  assetBalanceLabel,
  createEmptyAssetDraft,
  draftFromAsset,
  draftToAssetUpdate,
  draftToNewAsset,
  hasAssetDraftErrors,
  isAssetDraftDirty,
  validateAssetDraft,
} from '@vibe/core/features/asset-create/lib/assetDraft'
import type { Asset } from '@vibe/core/entities/asset/model/types'

const asset = (partial: Partial<Asset> = {}): Asset => ({
  id: 'a1',
  ledgerId: 'l1',
  name: '월급 통장',
  category1: '은행',
  category2: '입출금',
  balance: 1_200_000,
  currency: 'KRW',
  isActive: true,
  createdAt: new Date(2026, 0, 1),
  updatedAt: new Date(2026, 0, 1),
  createdBy: 'u1',
  ...partial,
})

describe('validateAssetDraft', () => {
  it('이름·종류·잔액만으로 저장할 수 있다(메모 없음, 잔액 0 허용)', () => {
    const draft = { ...createEmptyAssetDraft(), name: '지갑', category1: '현금', category2: '지갑' }
    expect(hasAssetDraftErrors(validateAssetDraft(draft))).toBe(false)
  })

  it('이름이 공백이거나 종류가 비면 오류 문구를 돌려준다', () => {
    const errors = validateAssetDraft({ ...createEmptyAssetDraft(), name: '   ' })
    expect(errors.name).toBe('이름을 입력해 주세요')
    expect(errors.category).toBe('종류를 골라 주세요')
  })

  it('대분류만 고르고 소분류가 없으면 종류 오류', () => {
    const errors = validateAssetDraft({ ...createEmptyAssetDraft(), name: 'a', category1: '은행' })
    expect(errors.category).toBeDefined()
  })

  it('음수·최대 금액 초과 잔액은 오류', () => {
    const base = { ...createEmptyAssetDraft(), name: 'a', category1: '은행', category2: '입출금' }
    expect(validateAssetDraft({ ...base, balance: -1 }).balance).toBeDefined()
    expect(validateAssetDraft({ ...base, balance: MAX_ASSET_BALANCE }).balance).toBeUndefined()
    expect(validateAssetDraft({ ...base, balance: MAX_ASSET_BALANCE + 1 }).balance).toBeDefined()
    expect(validateAssetDraft({ ...base, balance: Number.NaN }).balance).toBeDefined()
  })
})

describe('라벨', () => {
  it('부채 종류면 "남은 금액", 아니면 "잔액"', () => {
    expect(assetBalanceLabel(true)).toBe('남은 금액')
    expect(assetBalanceLabel(false)).toBe('잔액')
  })
})

describe('draftFromAsset / isAssetDraftDirty', () => {
  it('수정 초안은 값을 그대로 채우고 음수 잔액은 부호를 뗀다', () => {
    expect(draftFromAsset(asset({ balance: -500 })).balance).toBe(500)
    expect(draftFromAsset(asset({ memo: undefined })).memo).toBe('')
  })

  it('앞뒤 공백만 다르면 바뀐 것이 아니다', () => {
    const initial = draftFromAsset(asset())
    expect(isAssetDraftDirty(initial, { ...initial, name: ' 월급 통장 ' })).toBe(false)
    expect(isAssetDraftDirty(initial, { ...initial, balance: 1 })).toBe(true)
    expect(isAssetDraftDirty(initial, { ...initial, category2: '적금' })).toBe(true)
  })
})

describe('저장 값', () => {
  it('새 자산: 이름·메모 공백 제거, 메모가 비면 없음, 활성', () => {
    const draft = { name: ' 카드 ', category1: '부채', category2: '카드', balance: 7, memo: '  ' }
    expect(draftToNewAsset('l1', draft)).toEqual({
      ledgerId: 'l1',
      name: '카드',
      category1: '부채',
      category2: '카드',
      balance: 7,
      memo: undefined,
      isActive: true,
    })
  })

  it('수정: 잔액이 같으면 balance를 넘기지 않아 이력이 생기지 않는다', () => {
    const a = asset()
    const unchanged = draftToAssetUpdate(a, draftFromAsset(a))
    expect(unchanged).not.toHaveProperty('balance')
    // 옛 데이터의 음수 잔액도 절댓값이 같으면 건드리지 않는다
    const negative = asset({ balance: -300 })
    expect(draftToAssetUpdate(negative, draftFromAsset(negative))).not.toHaveProperty('balance')
  })

  it('수정: 잔액이 바뀌면 입력한 양수를 넘긴다', () => {
    const a = asset()
    expect(draftToAssetUpdate(a, { ...draftFromAsset(a), balance: 5 }).balance).toBe(5)
  })
})

// AES-GCM 암호문처럼 보이는 base64 문자열(40자 이상). 복호화에 실패하면 이 값이 그대로 남는다
const CIPHER = 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MGFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6'

describe('복호화되지 못한 값(D4)', () => {
  it('수정 초안은 암호문 이름·메모를 빈 칸으로 둔다', () => {
    const draft = draftFromAsset(asset({ name: CIPHER, memo: CIPHER }))
    expect(draft.name).toBe('')
    expect(draft.memo).toBe('')
    expect(JSON.stringify(draft)).not.toContain(CIPHER)
  })

  it('이름이 빈 칸이면 저장 검증에서 막힌다(새 이름을 입력해야 한다)', () => {
    const draft = draftFromAsset(asset({ name: CIPHER }))
    expect(validateAssetDraft(draft).name).toBeDefined()
    expect(isAssetDraftDirty(draft, draft)).toBe(false)
    expect(isAssetDraftDirty(draft, { ...draft, name: '새 이름' })).toBe(true)
  })

  it('새 이름을 입력하면 그 이름으로 저장 값이 만들어진다', () => {
    const a = asset({ name: CIPHER })
    expect(draftToAssetUpdate(a, { ...draftFromAsset(a), name: ' 새 이름 ' }).name).toBe('새 이름')
  })

  it('암호문 메모는 사용자가 건드리지 않으면 memo를 보내지 않아 지우지 않는다', () => {
    const a = asset({ memo: CIPHER })
    expect(draftToAssetUpdate(a, draftFromAsset(a))).not.toHaveProperty('memo')
    expect(draftToAssetUpdate(a, { ...draftFromAsset(a), memo: '새 메모' }).memo).toBe('새 메모')
  })

  it('읽을 수 있는 메모를 비우면 지운다(빈 문자열 전달)', () => {
    const a = asset({ memo: '생활비' })
    expect(draftToAssetUpdate(a, { ...draftFromAsset(a), memo: '' }).memo).toBe('')
  })
})
