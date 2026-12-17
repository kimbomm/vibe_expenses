import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import {
  createTransaction,
  updateTransactionById,
  deleteTransactionById,
  getTransactionById,
  getTransactionsByLedgerAndMonth,
  getTransactionsByLedgerAndMonths,
} from '@vibe/core/entities/transaction/api/transactionApi'

const L = 'ledger1'
const base = {
  ledgerId: L,
  type: 'expense' as const,
  // API는 암호화된 문자열을 그대로 저장해야 한다 (암호화는 store 레이어 책임)
  amount: 'ENC_AMOUNT' as unknown as number,
  date: new Date(2026, 0, 15, 12),
  category1: '식비',
  category2: '점심',
  description: 'ENC_DESC',
}

beforeEach(() => {
  fakeDb.reset()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('createTransaction', () => {
  it('날짜의 월 경로(YYYY-MM)에 저장하고 {YYYY-MM}_{id}를 반환한다', async () => {
    const id = await createTransaction(base, 'u1')
    expect(id).toMatch(/^2026-01_auto\d+$/)
    const docId = id.replace('2026-01_', '')
    expect(fakeDb.get(`ledgers/${L}/transactions/2026-01/items/${docId}`)).toBeDefined()
  })

  it('암호화된 amount/description/memo를 변환 없이 그대로 저장한다', async () => {
    const id = await createTransaction({ ...base, memo: 'ENC_MEMO' }, 'u1')
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    )!
    expect(saved.amount).toBe('ENC_AMOUNT')
    expect(saved.description).toBe('ENC_DESC')
    expect(saved.memo).toBe('ENC_MEMO')
    expect(saved.createdBy).toBe('u1')
  })

  it('memo와 결제수단이 없으면 null로 저장한다', async () => {
    const id = await createTransaction(base, 'u1')
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    )!
    expect(saved.memo).toBeNull()
    expect(saved.paymentMethod1).toBeNull()
    expect(saved.paymentMethod2).toBeNull()
  })

  it.each([
    ['월 첫날 00:00', new Date(2026, 2, 1, 0, 0, 0), '2026-03'],
    ['월 말일 23:59:59', new Date(2026, 0, 31, 23, 59, 59), '2026-01'],
    ['연말', new Date(2026, 11, 31, 23, 59, 59), '2026-12'],
    ['연초', new Date(2027, 0, 1, 0, 0, 0), '2027-01'],
    ['윤년 2/29', new Date(2028, 1, 29, 12), '2028-02'],
  ])('월 경계 %s -> %s', async (_n, date, month) => {
    const id = await createTransaction({ ...base, date }, 'u1')
    expect(id.startsWith(`${month}_`)).toBe(true)
  })
})

describe('updateTransactionById: 같은 월 수정', () => {
  it('문서를 이동하지 않고 필드만 갱신하며 createdAt/createdBy는 건드리지 않는다', async () => {
    const id = await createTransaction(base, 'u1')
    const docPath = `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    const before = fakeDb.get(docPath)!

    await updateTransactionById(
      L,
      id,
      {
        amount: 'NEW_ENC' as unknown as number,
        date: new Date(2026, 0, 20),
        createdBy: 'hacker',
        createdAt: new Date(0),
      } as any,
      'u2'
    )

    const after = fakeDb.get(docPath)!
    expect(after.amount).toBe('NEW_ENC')
    expect(after.updatedBy).toBe('u2')
    expect(after.createdBy).toBe(before.createdBy)
    expect(after.createdAt).toEqual(before.createdAt)
    expect(fakeDb.list(`ledgers/${L}/transactions/2026-01/items`)).toHaveLength(1)
  })

  it('빈 memo는 null로, undefined memo는 필드 유지', async () => {
    const id = await createTransaction({ ...base, memo: 'ENC_MEMO' }, 'u1')
    const docPath = `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    await updateTransactionById(L, id, { memo: undefined }, 'u1')
    expect(fakeDb.get(docPath)!.memo).toBe('ENC_MEMO')
    await updateTransactionById(L, id, { memo: '' }, 'u1')
    expect(fakeDb.get(docPath)!.memo).toBeNull()
  })

  it('잘못된 transactionId는 예외', async () => {
    await expect(updateTransactionById(L, 'badid', {}, 'u1')).rejects.toThrow(
      'Invalid transactionId format'
    )
  })
})

describe('updateTransactionById: 월 경계 이동(문서 재배치)', () => {
  it('날짜가 다른 달로 바뀌면 새 월에 생성하고 옛 문서를 삭제한다', async () => {
    const id = await createTransaction(
      { ...base, memo: 'ENC_MEMO', date: new Date(2026, 0, 31, 23, 0) },
      'u1'
    )
    const oldPath = `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    expect(fakeDb.get(oldPath)).toBeDefined()

    await updateTransactionById(L, id, { date: new Date(2026, 1, 1, 0, 0) }, 'u2')

    expect(fakeDb.get(oldPath)).toBeUndefined()
    expect(fakeDb.list(`ledgers/${L}/transactions/2026-01/items`)).toHaveLength(0)
    const moved = fakeDb.list(`ledgers/${L}/transactions/2026-02/items`)
    expect(moved).toHaveLength(1)
    const data = fakeDb.get(moved[0])!
    // 암호화 필드는 이동 중에도 변환 없이 유지된다
    expect(data.amount).toBe('ENC_AMOUNT')
    expect(data.description).toBe('ENC_DESC')
    expect(data.memo).toBe('ENC_MEMO')
    expect(data.createdBy).toBe('u1')
    expect(data.updatedBy).toBe('u2')
    expect(data.date).toEqual(new Date(2026, 1, 1, 0, 0))
  })

  it('이동과 동시에 수정한 암호화 필드가 새 문서에 반영된다', async () => {
    const id = await createTransaction({ ...base, date: new Date(2026, 4, 10) }, 'u1')
    await updateTransactionById(
      L,
      id,
      { date: new Date(2026, 5, 10), amount: 'NEW_ENC' as unknown as number },
      'u1'
    )
    const [path] = fakeDb.list(`ledgers/${L}/transactions/2026-06/items`)
    expect(fakeDb.get(path)!.amount).toBe('NEW_ENC')
  })

  it('연도 경계(12월 -> 1월) 이동', async () => {
    const id = await createTransaction({ ...base, date: new Date(2026, 11, 31) }, 'u1')
    await updateTransactionById(L, id, { date: new Date(2027, 0, 1) }, 'u1')
    expect(fakeDb.list(`ledgers/${L}/transactions/2026-12/items`)).toHaveLength(0)
    expect(fakeDb.list(`ledgers/${L}/transactions/2027-01/items`)).toHaveLength(1)
  })

  it('이동 시 빈 결제수단은 null, undefined 결제수단은 필드 제거 후 기존 값이 유지된다', async () => {
    const id = await createTransaction(
      { ...base, paymentMethod1: '카드', paymentMethod2: '신한', date: new Date(2026, 0, 5) },
      'u1'
    )
    await updateTransactionById(L, id, { date: new Date(2026, 1, 5), paymentMethod1: '' }, 'u1')
    const [path] = fakeDb.list(`ledgers/${L}/transactions/2026-02/items`)
    expect(fakeDb.get(path)!.paymentMethod1).toBeNull()
    expect(fakeDb.get(path)!.paymentMethod2).toBe('신한')
  })

  it('원본 문서가 없으면 예외를 던지고 새 문서를 만들지 않는다', async () => {
    await expect(
      updateTransactionById(L, '2026-01_missing', { date: new Date(2026, 1, 1) }, 'u1')
    ).rejects.toThrow('Transaction not found')
    expect(fakeDb.list(`ledgers/${L}/transactions/2026-02/items`)).toHaveLength(0)
  })

  it('이동 후 원래 transactionId로 조회하면 null (호출자가 새 ID를 알아야 함)', async () => {
    const id = await createTransaction(base, 'u1')
    await updateTransactionById(L, id, { date: new Date(2026, 1, 1) }, 'u1')
    expect(await getTransactionById(L, id)).toBeNull()
  })

  it('이동 후 새 transactionId({YYYY-MM}_{docId})를 반환하고 그 ID로 조회된다(D2)', async () => {
    const id = await createTransaction(base, 'u1')
    const result = await updateTransactionById(L, id, { date: new Date(2026, 1, 1) }, 'u1')
    expect(result).toMatch(/^2026-02_auto\d+$/)
    expect(result).not.toBe(id)
    const moved = await getTransactionById(L, result)
    expect(moved).not.toBeNull()
    expect(moved!.id).toBe(result)
  })

  it('같은 달 수정은 원래 transactionId를 그대로 반환한다', async () => {
    const id = await createTransaction(base, 'u1')
    expect(await updateTransactionById(L, id, { date: new Date(2026, 0, 2) }, 'u1')).toBe(id)
    expect(await updateTransactionById(L, id, { category1: '교통' }, 'u1')).toBe(id)
  })

  it('이동은 writeBatch 한 번(생성 1 + 삭제 1)으로 커밋된다(D1)', async () => {
    const id = await createTransaction(base, 'u1')
    fakeDb.writes = 0
    await updateTransactionById(L, id, { date: new Date(2026, 1, 1) }, 'u1')
    expect(fakeDb.commits).toBe(1)
    expect(fakeDb.writes).toBe(2)
  })

  it('batch 커밋이 실패하면 원래 문서만 남고 새 월에는 아무것도 생기지 않는다(D1)', async () => {
    const id = await createTransaction(base, 'u1')
    fakeDb.failNextCommit = new Error('network')
    await expect(
      updateTransactionById(L, id, { date: new Date(2026, 1, 1) }, 'u1')
    ).rejects.toThrow('network')
    expect(fakeDb.list(`ledgers/${L}/transactions/2026-01/items`)).toHaveLength(1)
    expect(fakeDb.list(`ledgers/${L}/transactions/2026-02/items`)).toHaveLength(0)
    expect(await getTransactionById(L, id)).not.toBeNull()
  })

  it('이동한 문서에 id·ledgerId를 쓰지 않고, 예전에 들어간 값도 지운다(D3)', async () => {
    const id = await createTransaction(base, 'u1')
    const oldPath = `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    // D3 이전 수정으로 ledgerId가 문서에 남아 있던 경우
    fakeDb.get(oldPath)!.ledgerId = L
    const result = await updateTransactionById(
      L,
      id,
      { ...base, id, date: new Date(2026, 1, 1) } as any,
      'u1'
    )
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-02/items/${result.replace('2026-02_', '')}`
    )!
    expect(saved).not.toHaveProperty('id')
    expect(saved).not.toHaveProperty('ledgerId')
  })

  it('이동 시 createdAt·createdBy는 원본을 유지하고 updates의 값으로 덮지 않는다', async () => {
    const id = await createTransaction(base, 'u1')
    const result = await updateTransactionById(
      L,
      id,
      { date: new Date(2026, 1, 1), createdBy: 'hacker', createdAt: new Date(0) } as any,
      'u2'
    )
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-02/items/${result.replace('2026-02_', '')}`
    )!
    expect(saved.createdBy).toBe('u1')
    expect(saved.createdAt).toEqual(new Date('2026-01-01T00:00:00Z'))
    expect(saved.updatedBy).toBe('u2')
  })
})

describe('updateTransactionById: 같은 월 수정의 D3', () => {
  it('같은 달 수정도 id·ledgerId를 문서에 쓰지 않는다', async () => {
    const id = await createTransaction(base, 'u1')
    await updateTransactionById(L, id, { ...base, id, category1: '교통' } as any, 'u1')
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    )!
    expect(saved).not.toHaveProperty('id')
    expect(saved).not.toHaveProperty('ledgerId')
    expect(saved.category1).toBe('교통')
  })
})

describe('내역(설명) 선택 항목', () => {
  it('내역이 빈 문자열이어도 생성되고 빈 문자열로 저장된다', async () => {
    const id = await createTransaction({ ...base, description: '' }, 'u1')
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    )!
    expect(saved.description).toBe('')
    expect((await getTransactionById(L, id))!.description).toBe('')
  })

  it('내역 필드가 없는 문서도 빈 문자열로 읽힌다', async () => {
    fakeDb.seed(`ledgers/${L}/transactions/2026-01/items/legacy`, {
      type: 'expense',
      amount: 'ENC',
      date: new Date(2026, 0, 3),
      category1: '식비',
      category2: '점심',
      createdBy: 'u1',
    })
    expect((await getTransactionById(L, '2026-01_legacy'))!.description).toBe('')
  })

  it('수정으로 내역을 비우면 빈 문자열이 저장된다', async () => {
    const id = await createTransaction(base, 'u1')
    await updateTransactionById(L, id, { description: '' }, 'u1')
    const saved = fakeDb.get(
      `ledgers/${L}/transactions/2026-01/items/${id.replace('2026-01_', '')}`
    )!
    expect(saved.description).toBe('')
  })
})

describe('조회/삭제', () => {
  it('월 조회는 {YYYY-MM}_{id} 형식 ID와 암호화 값을 그대로 돌려주고 날짜 내림차순', async () => {
    await createTransaction({ ...base, date: new Date(2026, 0, 1) }, 'u1')
    await createTransaction({ ...base, date: new Date(2026, 0, 20) }, 'u1')
    await createTransaction({ ...base, date: new Date(2026, 1, 3) }, 'u1')

    const jan = await getTransactionsByLedgerAndMonth(L, 2026, 1)
    expect(jan).toHaveLength(2)
    expect(jan[0].date.getDate()).toBe(20)
    expect(jan.every((t) => t.id.startsWith('2026-01_'))).toBe(true)
    expect(jan[0].amount).toBe('ENC_AMOUNT')
  })

  it('여러 월 조회는 한 달 실패해도 나머지를 반환하고 병합 후 날짜순 정렬', async () => {
    await createTransaction({ ...base, date: new Date(2026, 0, 1) }, 'u1')
    await createTransaction({ ...base, date: new Date(2026, 2, 1) }, 'u1')
    const all = await getTransactionsByLedgerAndMonths(L, ['2026-01', '2026-02', '2026-03'])
    expect(all.map((t) => t.date.getMonth())).toEqual([2, 0])
  })

  it('삭제는 월 경로의 문서만 지운다', async () => {
    const a = await createTransaction({ ...base, date: new Date(2026, 0, 1) }, 'u1')
    const b = await createTransaction({ ...base, date: new Date(2026, 1, 1) }, 'u1')
    await deleteTransactionById(L, a)
    expect(await getTransactionById(L, a)).toBeNull()
    expect(await getTransactionById(L, b)).not.toBeNull()
  })

  it('잘못된 ID 형식은 조회 null, 삭제 예외', async () => {
    expect(await getTransactionById(L, 'nope')).toBeNull()
    await expect(deleteTransactionById(L, 'nope')).rejects.toThrow('Invalid transactionId format')
  })

  it('월 조회 읽기 수는 해당 월 문서 수만큼이다(다른 월은 읽지 않는다)', async () => {
    await createTransaction({ ...base, date: new Date(2026, 0, 1) }, 'u1')
    await createTransaction({ ...base, date: new Date(2026, 1, 1) }, 'u1')
    fakeDb.reads = 0
    await getTransactionsByLedgerAndMonth(L, 2026, 1)
    expect(fakeDb.reads).toBe(1)
  })
})
