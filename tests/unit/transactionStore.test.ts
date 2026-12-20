import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import { generateEncryptionKey, isEncrypted } from '@vibe/core/crypto/encryption'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import {
  useTransactionStore,
  applyTransactionUpdate,
} from '@vibe/core/entities/transaction/model/store'
import type { Transaction } from '@vibe/core/entities/transaction/model/types'

const L = 'ledger1'
let key: string

const input = {
  ledgerId: L,
  type: 'expense' as const,
  amount: 12000,
  date: new Date(2026, 0, 31, 12),
  category1: '식비',
  category2: '점심',
  description: '테스트 내역',
  memo: '테스트 메모',
}

const docPath = (id: string) => {
  const [month, docId] = [id.slice(0, 7), id.slice(8)]
  return `ledgers/${L}/transactions/${month}/items/${docId}`
}

beforeEach(async () => {
  fakeDb.reset()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  key = await generateEncryptionKey()
  useLedgerStore.setState({ ledgers: [{ id: L, encryptionKey: key } as any] })
  useTransactionStore.setState({ transactions: {}, loading: {}, lastFetched: {}, error: null })
})

describe('updateTransaction: 월 이동과 캐시', () => {
  it('다른 달로 옮기면 새 ID를 돌려주고 캐시에서 옛 ID를 빼고 새 ID를 넣는다', async () => {
    const store = useTransactionStore.getState()
    const id = await store.addTransaction(input, 'u1')
    expect(useTransactionStore.getState().transactions[L].map((t) => t.id)).toEqual([id])

    fakeDb.reads = 0
    const newId = await useTransactionStore
      .getState()
      .updateTransaction(L, id, { ...input, date: new Date(2026, 1, 1, 9) }, 'u2')

    expect(newId).toMatch(/^2026-02_/)
    const cached = useTransactionStore.getState().transactions[L]
    expect(cached.map((t) => t.id)).toEqual([newId])
    expect(cached[0].date.getMonth()).toBe(1)
    expect(cached[0].amount).toBe(12000)
    expect(cached[0].updatedBy).toBe('u2')
    expect(cached[0].createdBy).toBe('u1')
    // 이동 경로는 원본 문서 1건만 읽는다(캐시는 다시 조회하지 않음)
    expect(fakeDb.reads).toBe(1)

    // 저장값은 암호문이고, 옛 문서는 없다
    expect(fakeDb.get(docPath(id))).toBeUndefined()
    const saved = fakeDb.get(docPath(newId))!
    expect(isEncrypted(saved.amount)).toBe(true)
    expect(saved).not.toHaveProperty('ledgerId')
  })

  it('같은 달 수정은 같은 ID를 돌려주고 다른 달 캐시를 지우지 않는다', async () => {
    const store = useTransactionStore.getState()
    const jan = await store.addTransaction(input, 'u1')
    const mar = await store.addTransaction({ ...input, date: new Date(2026, 2, 5) }, 'u1')

    const result = await useTransactionStore
      .getState()
      .updateTransaction(L, jan, { ...input, amount: 5000 }, 'u1')
    expect(result).toBe(jan)
    const cached = useTransactionStore.getState().transactions[L]
    expect(cached.map((t) => t.id).sort()).toEqual([jan, mar].sort())
    expect(cached.find((t) => t.id === jan)!.amount).toBe(5000)
  })
})

describe('applyTransactionUpdate', () => {
  const current: Transaction = {
    ...input,
    id: '2026-01_a',
    paymentMethod1: '카드',
    createdAt: new Date(0),
    createdBy: 'u1',
  }

  it('id·ledgerId·createdBy는 바뀌지 않고, 빈 메모·결제수단은 지워지며 undefined는 유지된다', () => {
    const next = applyTransactionUpdate(
      current,
      { ledgerId: 'x', createdBy: 'h', memo: '', paymentMethod1: undefined, description: '' },
      '2026-01_a',
      'u2'
    )
    expect(next.ledgerId).toBe(L)
    expect(next.createdBy).toBe('u1')
    expect(next.memo).toBeUndefined()
    expect(next.paymentMethod1).toBe('카드')
    expect(next.description).toBe('')
    expect(next.updatedBy).toBe('u2')
  })
})

describe('writeRevision: 검색 캐시 무효화 신호', () => {
  it('추가·수정·삭제가 성공할 때마다 1씩 늘어난다', async () => {
    const store = useTransactionStore.getState()
    const start = useTransactionStore.getState().writeRevision
    const id = await store.addTransaction(input, 'u1')
    expect(useTransactionStore.getState().writeRevision).toBe(start + 1)
    const newId = await store.updateTransaction(L, id, { amount: 1 }, 'u1')
    expect(useTransactionStore.getState().writeRevision).toBe(start + 2)
    await store.deleteTransaction(L, newId)
    expect(useTransactionStore.getState().writeRevision).toBe(start + 3)
  })

  it('쓰기가 실패하면 늘어나지 않는다', async () => {
    const start = useTransactionStore.getState().writeRevision
    await expect(useTransactionStore.getState().deleteTransaction(L, '없는-id')).rejects.toThrow()
    expect(useTransactionStore.getState().writeRevision).toBe(start)
  })
})
