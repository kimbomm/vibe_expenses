import { describe, expect, it } from 'vitest'
import {
  createEmptyDraft,
  decodeRecentCategory,
  draftFromTransaction,
  draftToTransactionInput,
  encodeRecentCategory,
  fromDateKey,
  getTransactionTitle,
  hasEmptyDescription,
  nextEntryDraft,
  retargetPrefilledDescription,
  hasDraftErrors,
  isDraftDirty,
  toDateKey,
  validateDraft,
} from '@vibe/core/lib/utils/transactionDraft'
import { resolveMemberName } from '@vibe/core/lib/utils/memberName'
import type { Transaction } from '@vibe/core/types'

const tx: Transaction = {
  id: '2026-12_abc',
  ledgerId: 'L1',
  type: 'expense',
  amount: 38000,
  date: new Date(2026, 11, 15, 9, 30),
  category1: '식비',
  category2: '외식',
  paymentMethod1: '신한카드',
  paymentMethod2: '일시불',
  description: '점심',
  memo: '부모님과',
  createdAt: new Date(2026, 11, 15),
  createdBy: 'u1',
}

describe('날짜 키', () => {
  it('로컬 날짜를 그대로 왕복한다', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    const back = fromDateKey('2026-01-05')
    expect(back && [back.getFullYear(), back.getMonth(), back.getDate()]).toEqual([2026, 0, 5])
  })

  it('없는 날짜와 잘못된 형식은 null', () => {
    expect(fromDateKey('2026-02-30')).toBeNull()
    expect(fromDateKey('2026-13-01')).toBeNull()
    expect(fromDateKey('15/12/2026')).toBeNull()
    expect(fromDateKey('')).toBeNull()
  })
})

describe('검증', () => {
  it('금액·카테고리·내역이 있으면 저장할 수 있다(메모는 선택)', () => {
    const draft = {
      ...createEmptyDraft(),
      amount: 1000,
      category1: '식비',
      category2: '외식',
      description: '점심',
    }
    expect(hasDraftErrors(validateDraft(draft))).toBe(false)
  })

  it.each(['', '   ', '\t\n'])('내역이 비었거나 공백뿐(%j)이면 저장을 거부한다', (description) => {
    const draft = {
      ...createEmptyDraft(),
      amount: 1000,
      category1: '식비',
      category2: '외식',
      description,
    }
    const errors = validateDraft(draft)
    expect(errors.description).toBeTruthy()
    expect(hasDraftErrors(errors)).toBe(true)
  })

  it.each(['', '   ', undefined])(
    '내역이 빈(%j) 기존 거래는 수정·복사 초안을 소분류 이름으로 미리 채워 저장할 수 있다',
    (description) => {
      const source = { ...tx, description } as Transaction
      const draft = draftFromTransaction(source)
      expect(draft.description).toBe(tx.category2)
      expect(validateDraft(draft).description).toBeUndefined()
      expect(hasEmptyDescription(source)).toBe(true)
      // baseline(처음 값)도 같은 초안이므로 열기만 해서는 바뀐 것으로 보지 않는다
      expect(isDraftDirty(draft, draftFromTransaction(source))).toBe(false)
    }
  )

  it('내역이 있는 기존 거래는 그대로 둔다', () => {
    expect(hasEmptyDescription(tx)).toBe(false)
    expect(draftFromTransaction(tx).description).toBe('점심')
  })

  it('복사 초안도 날짜만 바뀌고 내역은 소분류 이름으로 채워진다', () => {
    const draft = draftFromTransaction({ ...tx, description: '' }, new Date(2027, 0, 5, 12))
    expect(draft.date).toBe('2027-01-05')
    expect(draft.description).toBe(tx.category2)
  })

  it('저장 후 계속 입력은 날짜·카테고리·결제수단만 남기고 금액·내역·메모를 비운다', () => {
    const draft = { ...draftFromTransaction(tx), memo: '메모', paymentMethod1: '카드' }
    expect(nextEntryDraft(draft)).toEqual({
      ...draft,
      amount: 0,
      description: '',
      memo: '',
    })
    // 비운 초안은 내역 검증을 통과하지 못한다(같은 내역으로 두 번 저장되지 않는다)
    expect(validateDraft(nextEntryDraft(draft)).description).toBeTruthy()
  })

  it('금액 0은 오류', () => {
    const draft = { ...createEmptyDraft(), category1: '식비', category2: '외식' }
    expect(validateDraft(draft).amount).toBeTruthy()
  })

  it('소분류까지 골라야 한다(대분류만은 오류)', () => {
    const draft = { ...createEmptyDraft(), amount: 1000, category1: '식비' }
    expect(validateDraft(draft).category).toBeTruthy()
  })
})

describe('더티 판단', () => {
  it('처음 값과 같으면 아니다', () => {
    const initial = createEmptyDraft({ date: new Date(2026, 11, 15) })
    expect(isDraftDirty(initial, { ...initial })).toBe(false)
  })

  it('공백만 바뀐 문자열은 같은 값으로 본다', () => {
    const initial = createEmptyDraft()
    expect(isDraftDirty(initial, { ...initial, memo: '   ' })).toBe(false)
  })

  it('금액이나 카테고리가 바뀌면 더티', () => {
    const initial = createEmptyDraft()
    expect(isDraftDirty(initial, { ...initial, amount: 1 })).toBe(true)
    expect(isDraftDirty(initial, { ...initial, category1: '식비' })).toBe(true)
  })
})

describe('저장 값', () => {
  it('내역을 비워도 저장 값이 만들어지고 공백은 지운다', () => {
    const draft = {
      ...createEmptyDraft({ date: new Date(2026, 11, 15) }),
      amount: 5000,
      category1: '식비',
      category2: '외식',
      description: '  ',
      memo: ' 메모 ',
    }
    const input = draftToTransactionInput('L1', draft)
    expect(input.description).toBe('')
    expect(input.memo).toBe('메모')
    expect(input.ledgerId).toBe('L1')
    expect(input.date.getDate()).toBe(15)
  })

  it('수입이면 결제수단을 비운다', () => {
    const draft = { ...draftFromTransaction(tx), type: 'income' as const }
    const input = draftToTransactionInput('L1', draft)
    expect(input.paymentMethod1).toBe('')
    expect(input.paymentMethod2).toBe('')
  })

  it('거래에서 만든 초안은 값을 그대로 담는다', () => {
    expect(draftFromTransaction(tx)).toMatchObject({
      amount: 38000,
      date: '2026-12-15',
      category2: '외식',
      paymentMethod2: '일시불',
    })
  })
})

describe('제목', () => {
  it('내역이 비면 소분류 이름', () => {
    expect(getTransactionTitle({ description: '', category2: '외식' })).toBe('외식')
    expect(getTransactionTitle({ description: '  ', category2: '외식' })).toBe('외식')
    expect(getTransactionTitle({ description: '점심', category2: '외식' })).toBe('점심')
  })
})

describe('최근 카테고리 저장 형식', () => {
  it('대분류와 소분류를 구분자로 묶고 되돌린다', () => {
    const encoded = encodeRecentCategory('식비', '외식')
    expect(decodeRecentCategory(encoded)).toEqual({ category1: '식비', category2: '외식' })
  })

  it('형식이 맞지 않으면 null', () => {
    expect(decodeRecentCategory('식비')).toBeNull()
    expect(decodeRecentCategory('')).toBeNull()
  })
})

describe('멤버 이름', () => {
  const members = [
    { userId: 'u1', name: '지은' },
    { userId: 'u2', name: '  ' },
  ]
  it('이름이 있으면 이름', () => {
    expect(resolveMemberName(members, 'u1')).toBe('지은')
  })
  it('없거나 비어 있으면 "멤버"', () => {
    expect(resolveMemberName(members, 'u2')).toBe('멤버')
    expect(resolveMemberName(members, 'u9')).toBe('멤버')
    expect(resolveMemberName(undefined, 'u1')).toBe('멤버')
    expect(resolveMemberName(members, undefined)).toBe('멤버')
  })
})

describe('retargetPrefilledDescription', () => {
  it('미리 채운 값 그대로면 새 소분류 이름을 따라가고 안내를 유지한다', () => {
    expect(retargetPrefilledDescription('외식', '외식', '배달')).toEqual({
      description: '배달',
      prefilled: '배달',
    })
  })

  it('사용자가 내역을 고쳤다면 건드리지 않고 안내를 끈다', () => {
    expect(retargetPrefilledDescription('점심 김치찌개', '외식', '배달')).toEqual({
      description: '점심 김치찌개',
      prefilled: null,
    })
  })

  it('새 소분류가 아직 없으면(대분류만 바꿈) 그대로 둔다', () => {
    expect(retargetPrefilledDescription('외식', '외식', '')).toEqual({
      description: '외식',
      prefilled: '외식',
    })
  })

  it('미리 채운 적이 없으면 아무것도 바꾸지 않는다', () => {
    expect(retargetPrefilledDescription('점심', null, '배달')).toEqual({
      description: '점심',
      prefilled: null,
    })
  })

  it('연속 카테고리 변경도 따라간다', () => {
    const first = retargetPrefilledDescription('외식', '외식', '배달')
    expect(retargetPrefilledDescription(first.description, first.prefilled, '카페').description).toBe(
      '카페'
    )
  })
})
