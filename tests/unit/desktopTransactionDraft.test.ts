import { describe, it, expect } from 'vitest'
import {
  buildRecordMeta,
  buildSavePayload,
  parseMonthFromTransactionId,
  resolveLastPayment,
  resolveRecentCategories,
  toCopyDraft,
} from '../../packages/desktop/src/features/transaction-create/lib/transactionDraft'
import { draftFromTransaction, encodeRecentCategory } from '@vibe/core/lib/utils/transactionDraft'
import { resolveMemberName } from '@vibe/core/lib/utils/memberName'
import type { LedgerCategories, Member, Transaction } from '@vibe/core/types'

// PC 드로어에만 필요한 로직. 금액·검증·초안·변경 감지는 core 테스트(transactionDraft, amountInput)에 있다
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
const nameOf = (id: string | undefined | null) => resolveMemberName(members, id)

describe('buildSavePayload', () => {
  const draft = draftFromTransaction(tx)

  it('수정에서 날짜를 바꾸지 않으면 원래 Date를 그대로 쓴다', () => {
    expect(buildSavePayload(draft, 'L', tx).date).toBe(tx.date)
  })

  it('날짜를 다른 달로 바꾸면 새 날짜로 만든다', () => {
    const payload = buildSavePayload({ ...draft, date: '2027-01-02' }, 'L', tx)
    expect(payload.date.getFullYear()).toBe(2027)
    expect(payload.date.getMonth()).toBe(0)
  })

  it('비운 결제수단·메모는 빈 문자열로 보내 기존 값이 지워진다', () => {
    const payload = buildSavePayload(
      { ...draft, paymentMethod1: '', paymentMethod2: '', memo: '', description: ' ' },
      'L'
    )
    expect(payload).toMatchObject({
      paymentMethod1: '',
      paymentMethod2: '',
      memo: '',
      description: '',
    })
  })
})

describe('resolveRecentCategories', () => {
  const recent = [
    encodeRecentCategory('식비', '카페'),
    encodeRecentCategory('급여', '월급'),
    encodeRecentCategory('삭제된', '항목'),
    encodeRecentCategory('교통', '버스'),
    encodeRecentCategory('식비', '외식'),
    '형식이 다른 값',
  ]

  it('지금 종류에 아직 있는 것만, 최대 3개, 순서 유지', () => {
    expect(resolveRecentCategories(recent, 'expense', categories).map((c) => c.category2)).toEqual([
      '카페',
      '버스',
      '외식',
    ])
    expect(resolveRecentCategories(recent, 'income', categories)).toHaveLength(1)
    expect(resolveRecentCategories(recent, 'expense', categories, 2)).toHaveLength(2)
  })
})

describe('resolveLastPayment', () => {
  it('가장 최근 결제수단 이름. 카테고리에서 사라졌거나 없으면 빈 문자열', () => {
    expect(resolveLastPayment(['신한카드', '현금'], categories)).toBe('신한카드')
    expect(resolveLastPayment(['삭제됨'], categories)).toBe('')
    expect(resolveLastPayment([], categories)).toBe('')
  })
})

describe('parseMonthFromTransactionId', () => {
  it('거래 ID 앞의 YYYY-MM을 읽는다', () => {
    expect(parseMonthFromTransactionId('2026-03_abc123')).toEqual({ year: 2026, month: 3 })
    expect(parseMonthFromTransactionId('abc123')).toBeNull()
    expect(parseMonthFromTransactionId('2026-13_abc')).toBeNull()
  })
})

describe('buildRecordMeta', () => {
  it('작성자·마지막 수정자를 보여 주고, 수정자가 없으면 작성자만', () => {
    expect(buildRecordMeta(tx, nameOf)).toBe('지은 작성 · 12월 15일 · 마지막 수정 민수')
    expect(buildRecordMeta({ ...tx, updatedBy: undefined }, nameOf)).toBe('지은 작성 · 12월 15일')
  })

  it('이름을 못 찾으면 "멤버"', () => {
    expect(buildRecordMeta(tx, (id) => resolveMemberName(undefined, id))).toBe(
      '멤버 작성 · 12월 15일 · 마지막 수정 멤버'
    )
  })
})

describe('toCopyDraft', () => {
  it('날짜만 오늘로 바꾸고 나머지 값은 그대로 둔다', () => {
    const draft = draftFromTransaction(tx)
    const copy = toCopyDraft(draft, new Date(2026, 11, 18, 8))
    expect(copy.date).toBe('2026-12-18')
    expect({ ...copy, date: draft.date }).toEqual(draft)
  })
})
