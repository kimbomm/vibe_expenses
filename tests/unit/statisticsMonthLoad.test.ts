import { beforeEach, describe, expect, it, vi } from 'vitest'

const getByMonth = vi.fn()
vi.mock('../../packages/core/src/entities/transaction/api/transactionApi', () => ({
  getTransactionsByLedgerAndMonth: (...args: unknown[]) => getByMonth(...args),
  createTransaction: vi.fn(),
  updateTransactionById: vi.fn(),
  deleteTransactionById: vi.fn(),
  getTransactionsByLedger: vi.fn(),
  getTransactionsByLedgerAndMonths: vi.fn(),
}))
vi.mock('../../packages/core/src/firebase/config', () => ({ db: {}, auth: {} }))

const { loadMonthCached } = await import(
  '../../packages/core/src/entities/transaction/model/useMonthTransactions'
)
const { useTransactionStore } = await import(
  '../../packages/core/src/entities/transaction/model/store'
)

describe('loadMonthCached: 달별 성공·실패', () => {
  beforeEach(() => {
    getByMonth.mockReset()
    useTransactionStore.setState({ transactions: {}, loading: {}, lastFetched: {}, error: null })
  })

  it('병렬 중 한 달이 즉시 실패해도 다른 달 성공에 가려지지 않고 캐시에 기록되지 않는다', async () => {
    const ledger = 'ledger-a'
    getByMonth.mockImplementation(async (_l: string, _y: number, m: number) => {
      if (m === 9) throw new Error('fail')
      await new Promise((r) => setTimeout(r, 5))
      return []
    })
    const months = ['2026-08', '2026-09', '2026-10']
    const results = await Promise.all(months.map((m) => loadMonthCached(ledger, m)))
    expect(results).toEqual([false, true, false])

    // 성공한 달은 캐시에 있어 다시 읽지 않고, 실패한 달만 다시 읽는다
    getByMonth.mockClear()
    getByMonth.mockResolvedValue([])
    const again = await Promise.all(months.map((m) => loadMonthCached(ledger, m)))
    expect(again).toEqual([false, false, false])
    expect(getByMonth).toHaveBeenCalledTimes(1)
    expect(getByMonth.mock.calls[0][2]).toBe(9)

    // 복구된 뒤에는 모두 캐시
    getByMonth.mockClear()
    await Promise.all(months.map((m) => loadMonthCached(ledger, m)))
    expect(getByMonth).not.toHaveBeenCalled()
  })

  it('같은 달을 동시에 부르면 읽기는 한 번이고 둘 다 같은 결과를 받는다', async () => {
    getByMonth.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5))
      throw new Error('fail')
    })
    const [a, b] = await Promise.all([
      loadMonthCached('ledger-b', '2026-07'),
      loadMonthCached('ledger-b', '2026-07'),
    ])
    expect(getByMonth).toHaveBeenCalledTimes(1)
    expect([a, b]).toEqual([true, true])
  })
})
