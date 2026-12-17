import { describe, it, expect } from 'vitest'
import {
  MAX_AMOUNT,
  buildRecordMeta,
  buildSavePayload,
  createEmptyDraft,
  decodeCategoryChoice,
  decodePaymentChoice,
  draftFromTransaction,
  encodeCategoryChoice,
  encodePaymentChoice,
  isDraftDirty,
  parseAmountInput,
  parseDateString,
  parseMonthFromTransactionId,
  resolveLastPayment,
  resolveMemberName,
  resolveRecentCategories,
  validateDraft,
} from '../../packages/desktop/src/features/transaction-create/lib/transactionDraft'
import type { LedgerCategories, Member, Transaction } from '@vibe/core/types'

const categories: LedgerCategories = {
  income: { 급여: ['월급'] },
  expense: { 식비: ['외식', '카페'], 교통: ['버스'], 기타: [] },
  payment: { 신한카드: ['일시불', '할부'], 현금: [] },
  asset: {},
}

const tx: Transaction = {
  id: '2026-12_abc',
  ledgerId: 'L',
  type: 'expense',
  amount: 38000,
  date: new Date(2026, 11, 15, 9, 30),
  category1: '식비',
  category2: '외식',
  paymentMethod1: '신한카드',
  paymentMethod2: '일시불',
  description: '점심',
  memo: '메모',
  createdAt: new Date(2026, 11, 15, 10, 0),
  createdBy: 'u1',
  updatedBy: 'u2',
}

const members: Member[] = [
  { userId: 'u1', email: 'a@x.test', name: '지은', role: 'owner', joinedAt: new Date() },
  { userId: 'u2', email: 'b@x.test', name: '민수', role: 'editor', joinedAt: new Date() },
]

describe('parseAmountInput', () => {
  it('숫자만 뽑고 천 단위 구분자·글자는 무시한다', () => {
    expect(parseAmountInput('38,000원', 0)).toBe(38000)
    expect(parseAmountInput('', 500)).toBe(0)
    expect(parseAmountInput('abc', 500)).toBe(0)
    expect(parseAmountInput('007', 0)).toBe(7)
  })

  it('상한 9,999,999,999원을 넘으면 직전 값을 유지한다', () => {
    expect(parseAmountInput('9,999,999,999', 0)).toBe(MAX_AMOUNT)
    expect(parseAmountInput('99,999,999,990', MAX_AMOUNT)).toBe(MAX_AMOUNT)
    expect(parseAmountInput('10000000000', 123)).toBe(123)
    expect(parseAmountInput('99999999999999999999', 123)).toBe(123)
  })
})

describe('parseDateString', () => {
  it('정상 날짜는 로컬 날짜로, 없는 날짜·형식 오류는 null', () => {
    const d = parseDateString('2026-12-15')
    expect(d?.getFullYear()).toBe(2026)
    expect(d?.getMonth()).toBe(11)
    expect(d?.getDate()).toBe(15)
    expect(parseDateString('2026-02-30')).toBeNull()
    expect(parseDateString('')).toBeNull()
    expect(parseDateString('2026-1-5')).toBeNull()
    expect(parseDateString('1999-01-01')).toBeNull()
  })
})

describe('validateDraft', () => {
  const base = { ...createEmptyDraft(new Date(2026, 11, 15)), amount: 1000 }

  it('금액과 카테고리(대·소분류)만 있으면 통과한다. 내역은 비워도 된다', () => {
    expect(
      validateDraft({ ...base, category1: '식비', category2: '외식', description: '' })
    ).toEqual({})
  })

  it('금액 0, 소분류 없음, 날짜 오류를 각각 알려 준다', () => {
    expect(validateDraft({ ...base, amount: 0, category1: '식비', category2: '외식' }).amount).toBe(
      '금액을 입력해 주세요'
    )
    expect(validateDraft({ ...base, category1: '식비', category2: '' }).category).toBeTruthy()
    expect(validateDraft({ ...base, category1: '', category2: '' }).category).toBeTruthy()
    expect(
      validateDraft({ ...base, category1: '식비', category2: '외식', date: '' }).date
    ).toBeTruthy()
  })
})

describe('isDraftDirty', () => {
  const initial = createEmptyDraft(new Date(2026, 11, 15))

  it('아무것도 바꾸지 않았으면 false, 공백만 바뀐 내역·메모도 false', () => {
    expect(isDraftDirty(initial, { ...initial })).toBe(false)
    expect(isDraftDirty(initial, { ...initial, description: '  ', memo: ' ' })).toBe(false)
  })

  it('금액·카테고리·내역을 입력하면 true', () => {
    expect(isDraftDirty(initial, { ...initial, amount: 1 })).toBe(true)
    expect(isDraftDirty(initial, { ...initial, category1: '식비' })).toBe(true)
    expect(isDraftDirty(initial, { ...initial, description: '점심' })).toBe(true)
  })
})

describe('buildSavePayload', () => {
  const draft = draftFromTransaction(tx)

  it('내역을 비워도 빈 문자열로 만든다(필수 아님)', () => {
    const payload = buildSavePayload({ ...draft, description: '   ' }, 'L')
    expect(payload.description).toBe('')
  })

  it('수정에서 날짜를 바꾸지 않으면 원래 Date를 그대로 쓴다', () => {
    expect(buildSavePayload(draft, 'L', tx).date).toBe(tx.date)
  })

  it('날짜를 다른 달로 바꾸면 새 날짜(로컬)로 만든다', () => {
    const payload = buildSavePayload({ ...draft, date: '2027-01-02' }, 'L', tx)
    expect(payload.date.getFullYear()).toBe(2027)
    expect(payload.date.getMonth()).toBe(0)
    expect(payload.date.getDate()).toBe(2)
  })

  it('비운 결제수단·메모는 빈 문자열로 보내 기존 값이 지워지게 하고, 수입이면 결제수단을 지운다', () => {
    const cleared = buildSavePayload(
      { ...draft, paymentMethod1: '', paymentMethod2: '', memo: '' },
      'L'
    )
    expect(cleared.paymentMethod1).toBe('')
    expect(cleared.memo).toBe('')
    const income = buildSavePayload({ ...draft, type: 'income' }, 'L')
    expect(income.paymentMethod1).toBe('')
    expect(income.paymentMethod2).toBe('')
  })
})

describe('최근 쓴 항목 인코딩', () => {
  it('카테고리 선택을 저장했다가 그대로 읽는다', () => {
    const value = encodeCategoryChoice({ type: 'expense', category1: '식비', category2: '외식' })
    expect(decodeCategoryChoice(value)).toEqual({
      type: 'expense',
      category1: '식비',
      category2: '외식',
    })
    expect(decodeCategoryChoice('이상한 값')).toBeNull()
    expect(decodeCategoryChoice('expense|식비')).toBeNull()
    expect(decodeCategoryChoice('transfer|식비|외식')).toBeNull()
  })

  it('결제수단 선택을 저장했다가 그대로 읽는다', () => {
    const value = encodePaymentChoice({ paymentMethod1: '신한카드', paymentMethod2: '일시불' })
    expect(decodePaymentChoice(value)).toEqual({
      paymentMethod1: '신한카드',
      paymentMethod2: '일시불',
    })
    expect(decodePaymentChoice('현금|')).toEqual({ paymentMethod1: '현금', paymentMethod2: '' })
    expect(decodePaymentChoice('')).toBeNull()
  })
})

describe('resolveRecentCategories', () => {
  const recent = [
    encodeCategoryChoice({ type: 'expense', category1: '식비', category2: '카페' }),
    encodeCategoryChoice({ type: 'income', category1: '급여', category2: '월급' }),
    encodeCategoryChoice({ type: 'expense', category1: '삭제된', category2: '항목' }),
    encodeCategoryChoice({ type: 'expense', category1: '교통', category2: '버스' }),
    encodeCategoryChoice({ type: 'expense', category1: '식비', category2: '외식' }),
    encodeCategoryChoice({ type: 'expense', category1: '식비', category2: '없는소분류' }),
  ]

  it('지금 종류이고 아직 카테고리에 있는 것만, 최대 3개, 순서 유지', () => {
    const result = resolveRecentCategories(recent, 'expense', categories)
    expect(result.map((c) => c.category2)).toEqual(['카페', '버스', '외식'])
    expect(resolveRecentCategories(recent, 'income', categories)).toHaveLength(1)
    expect(resolveRecentCategories(recent, 'expense', categories, 2)).toHaveLength(2)
  })
})

describe('resolveLastPayment', () => {
  it('가장 최근에 쓴 것 중 아직 있는 결제수단을 돌려준다', () => {
    const recent = [
      encodePaymentChoice({ paymentMethod1: '삭제된카드', paymentMethod2: '' }),
      encodePaymentChoice({ paymentMethod1: '신한카드', paymentMethod2: '할부' }),
    ]
    expect(resolveLastPayment(recent, categories)).toEqual({
      paymentMethod1: '신한카드',
      paymentMethod2: '할부',
    })
  })

  it('세부 결제수단이 사라졌으면 대분류만 쓰고, 없으면 undefined', () => {
    const recent = [encodePaymentChoice({ paymentMethod1: '신한카드', paymentMethod2: '사라짐' })]
    expect(resolveLastPayment(recent, categories)).toEqual({
      paymentMethod1: '신한카드',
      paymentMethod2: '',
    })
    expect(resolveLastPayment([], categories)).toBeUndefined()
  })
})

describe('parseMonthFromTransactionId', () => {
  it('거래 ID 앞의 YYYY-MM을 읽는다', () => {
    expect(parseMonthFromTransactionId('2026-03_abc123')).toEqual({ year: 2026, month: 3 })
    expect(parseMonthFromTransactionId('abc123')).toBeNull()
    expect(parseMonthFromTransactionId('2026-13_abc')).toBeNull()
  })
})

describe('RecordMeta', () => {
  it('멤버 이름으로 작성자·마지막 수정자를 보여 준다', () => {
    expect(buildRecordMeta(tx, members)).toBe('지은 작성 · 12월 15일 · 마지막 수정 민수')
  })

  it('마지막 수정자가 없으면 작성자만 보인다', () => {
    expect(buildRecordMeta({ ...tx, updatedBy: undefined }, members)).toBe('지은 작성 · 12월 15일')
  })

  it('이름을 못 가져오면 "멤버"로 보이고 오류가 나지 않는다', () => {
    expect(resolveMemberName(undefined, 'u1')).toBe('멤버')
    expect(resolveMemberName(members, 'unknown')).toBe('멤버')
    expect(resolveMemberName(members, undefined)).toBe('멤버')
    expect(buildRecordMeta(tx, undefined)).toBe('멤버 작성 · 12월 15일 · 마지막 수정 멤버')
  })
})
