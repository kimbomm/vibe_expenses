import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))

import { generateEncryptionKey } from '@vibe/core/crypto/encryption'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { getTransactionsByLedgerAndMonth } from '@vibe/core/entities/transaction/api/transactionApi'
import { decryptTransactions } from '@vibe/core/entities/transaction/lib/transactionCrypto'
import {
  invalidateSearchMonthCache,
  loadSearchMonths,
  SEARCH_MONTH_CACHE_TTL_MS,
} from '@vibe/core/features/transaction-search/model/useTransactionSearch'

const L = 'ledger-search'
const MONTHS = ['2026-10', '2026-11', '2026-12']
let key: string
/** 서버에서 실제로 읽은 달(검색 경로) */
let fetched: string[]

const base = {
  ledgerId: L,
  type: 'expense' as const,
  category1: '식비',
  category2: '점심',
  description: '내역',
}
const at = (monthKey: string, day = 10) => {
  const [y, m] = monthKey.split('-').map(Number)
  return new Date(y, m - 1, day, 12)
}

async function search(options: { force?: boolean; now?: number } = {}) {
  return loadSearchMonths({
    ledgerId: L,
    monthKeys: MONTHS,
    force: options.force ?? false,
    now: options.now,
    fetchMonth: async (monthKey) => {
      fetched.push(monthKey)
      const [y, m] = monthKey.split('-').map(Number)
      return decryptTransactions(await getTransactionsByLedgerAndMonth(L, y, m), key)
    },
  })
}

const total = (items: { amount: number }[]) => items.reduce((sum, t) => sum + t.amount, 0)

beforeEach(async () => {
  fakeDb.reset()
  invalidateSearchMonthCache()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  key = await generateEncryptionKey()
  useLedgerStore.setState({ ledgers: [{ id: L, encryptionKey: key } as any] })
  useTransactionStore.setState({
    transactions: {},
    loading: {},
    lastFetched: {},
    error: null,
    writeRevision: 0,
    monthWriteRevision: {},
  })
  const store = useTransactionStore.getState()
  for (const [i, m] of MONTHS.entries()) {
    await store.addTransaction({ ...base, amount: (i + 1) * 1000, date: at(m) }, 'u1', {
      refetch: false,
    })
  }
  fetched = []
})

describe('검색 캐시: 쓰기 뒤 바뀐 달만 다시 읽기', () => {
  it('처음에는 기간 전체를 읽고, 쓰기가 없으면 다시 읽지 않는다', async () => {
    const first = await search()
    expect(first.read).toBe(3)
    expect(total(first.items)).toBe(6000)
    fetched = []
    const again = await search()
    expect(again.read).toBe(0)
    expect(fetched).toEqual([])
    expect(total(again.items)).toBe(6000)
  })

  it('거래 추가 1회 → 그 달만 다시 읽는다', async () => {
    await search()
    fetched = []
    await useTransactionStore
      .getState()
      .addTransaction({ ...base, amount: 500, date: at('2026-11', 20) }, 'u1', { refetch: false })
    const r = await search()
    expect(fetched).toEqual(['2026-11'])
    expect(r.read).toBe(1)
    expect(total(r.items)).toBe(6500)
  })

  it('같은 달 수정 → 그 달만 다시 읽는다', async () => {
    const { items } = await search()
    const dec = items.find((t) => t.date.getMonth() === 11)!
    useTransactionStore.setState({ transactions: { [L]: items } })
    fetched = []
    await useTransactionStore.getState().updateTransaction(dec.id, { amount: 9000 }, 'u1')
    const r = await search()
    expect(fetched).toEqual(['2026-12'])
    expect(total(r.items)).toBe(1000 + 2000 + 9000)
  })

  it('월 이동 수정 → 옛 달과 새 달 둘 다 다시 읽고 합계가 그대로다', async () => {
    const { items } = await search()
    const oct = items.find((t) => t.date.getMonth() === 9)!
    useTransactionStore.setState({ transactions: { [L]: items } })
    fetched = []
    const newId = await useTransactionStore
      .getState()
      .updateTransaction(oct.id, { date: at('2026-12', 25) }, 'u1')
    expect(newId).toMatch(/^2026-12_/)
    const r = await search()
    expect(fetched.sort()).toEqual(['2026-10', '2026-12'])
    expect(total(r.items)).toBe(6000)
    // 옮긴 거래는 한 번만 나온다(옛 달에 남지 않음)
    expect(r.items.filter((t) => t.amount === 1000).map((t) => t.id)).toEqual([newId])
  })

  it('삭제 → 그 달만 다시 읽고 합계에서 빠진다', async () => {
    const { items } = await search()
    const nov = items.find((t) => t.date.getMonth() === 10)!
    useTransactionStore.setState({ transactions: { [L]: items } })
    fetched = []
    await useTransactionStore.getState().deleteTransaction(nov.id)
    const r = await search()
    expect(fetched).toEqual(['2026-11'])
    expect(total(r.items)).toBe(4000)
  })

  it('가져오기(여러 달 일괄) → 들어간 달만 한 번씩 다시 읽는다', async () => {
    await search()
    fetched = []
    const store = useTransactionStore.getState()
    for (const [m, amount] of [
      ['2026-10', 10],
      ['2026-10', 20],
      ['2026-12', 30],
      ['2025-01', 40], // 검색 기간 밖
    ] as const) {
      await store.addTransaction({ ...base, amount, date: at(m) }, 'u1', { refetch: false })
    }
    const r = await search()
    expect(fetched.sort()).toEqual(['2026-10', '2026-12'])
    expect(total(r.items)).toBe(6000 + 10 + 20 + 30)
  })

  it('다른 가계부에 쓴 거래는 이 가계부의 캐시를 건드리지 않는다', async () => {
    await search()
    fetched = []
    useLedgerStore.setState({
      ledgers: [{ id: L, encryptionKey: key } as any, { id: 'other', encryptionKey: key } as any],
    })
    await useTransactionStore
      .getState()
      .addTransaction({ ...base, ledgerId: 'other', amount: 1, date: at('2026-11') }, 'u1', {
        refetch: false,
      })
    const r = await search()
    expect(fetched).toEqual([])
    expect(r.read).toBe(0)
  })

  it('쓰기 요청이 실패해도 영향받을 달은 다시 읽는다(서버 반영 여부를 모름)', async () => {
    const { items } = await search()
    const oct = items.find((t) => t.date.getMonth() === 9)!
    useTransactionStore.setState({ transactions: { [L]: items } })
    fetched = []
    fakeDb.failNextCommit = new Error('network')
    await expect(
      useTransactionStore.getState().updateTransaction(oct.id, { date: at('2026-11') }, 'u1')
    ).rejects.toThrow()
    const r = await search()
    expect(fetched.sort()).toEqual(['2026-10', '2026-11'])
    expect(total(r.items)).toBe(6000)
  })

  it('TTL이 지난 달과 다시 시도(force)는 기존처럼 모두 읽는다', async () => {
    const t0 = Date.now()
    await search({ now: t0 })
    fetched = []
    await search({ now: t0 + SEARCH_MONTH_CACHE_TTL_MS + 1 })
    expect(fetched.sort()).toEqual(MONTHS)
    fetched = []
    await search({ force: true })
    expect(fetched.sort()).toEqual(MONTHS)
  })

  it('한 달이라도 읽기에 실패하면 아무 달도 캐시하지 않는다', async () => {
    await expect(
      loadSearchMonths({
        ledgerId: L,
        monthKeys: MONTHS,
        force: false,
        fetchMonth: async (m) => {
          if (m === '2026-11') throw new Error('fail')
          return []
        },
      })
    ).rejects.toThrow()
    const r = await search()
    expect(fetched.sort()).toEqual(MONTHS)
    expect(total(r.items)).toBe(6000)
  })

  it('읽는 도중 그 달에 쓰기가 끝나면 다음 조회에서 그 달을 다시 읽는다', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const pending = loadSearchMonths({
      ledgerId: L,
      monthKeys: MONTHS,
      force: false,
      fetchMonth: async (m) => {
        const [y, mo] = m.split('-').map(Number)
        const raw = await getTransactionsByLedgerAndMonth(L, y, mo)
        await gate
        return decryptTransactions(raw, key)
      },
    })
    await useTransactionStore
      .getState()
      .addTransaction({ ...base, amount: 7, date: at('2026-12') }, 'u1', { refetch: false })
    release()
    await pending
    const r = await search()
    expect(fetched).toEqual(['2026-12'])
    expect(total(r.items)).toBe(6007)
  })
})
