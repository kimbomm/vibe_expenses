import { create } from 'zustand'
import {
  createTransaction,
  updateTransactionById,
  deleteTransactionById,
  getTransactionsByLedger,
  getTransactionsByLedgerAndMonth,
  getTransactionsByLedgerAndMonths,
} from '../api/transactionApi'
import {
  encryptTransaction,
  encryptTransactionUpdate,
  decryptTransactions,
} from '../lib/transactionCrypto'
import { monthKeyFromTransactionId, monthWriteKey, transactionMonthKey } from '../lib/monthKey'
import { useLedgerStore } from '../../ledger/model/store'
import type { Transaction } from './types'

interface TransactionState {
  transactions: Record<string, Transaction[]> // ledgerId -> transactions[]
  loading: Record<string, boolean>
  error: string | null
  lastFetched: Record<string, number> // ledgerId -> timestamp
  /**
   * 거래 쓰기(추가·수정·삭제·일괄 가져오기 포함)를 서버에 보낼 때마다 1씩 늘어난다.
   * 스토어 밖에 따로 캐시를 둔 곳(검색)이 이 값이 바뀌면 monthWriteRevision으로 바뀐 달을 확인한다
   */
  writeRevision: number
  /**
   * 달별 마지막 쓰기의 writeRevision(키: `${ledgerId}_${YYYY-MM}`).
   * 검색 캐시는 읽기 시작 때의 writeRevision보다 이 값이 크면 그 달만 다시 읽는다.
   * 월 이동 수정은 옛 달과 새 달 둘 다 기록한다
   */
  monthWriteRevision: Record<string, number>

  // Actions
  fetchTransactions: (ledgerId: string) => Promise<void>
  /**
   * 한 달 조회. 성공하면 true, 실패하면 false(공유 error 값과 별개로 이 호출의 결과).
   * 같은 달 조회가 진행 중이면 그 조회의 결과를 함께 기다린다
   */
  fetchTransactionsByMonth: (ledgerId: string, year: number, month: number) => Promise<boolean>
  fetchTransactionsByMonths: (ledgerId: string, monthKeys: string[]) => Promise<void>
  addTransaction: (
    transaction: Omit<Transaction, 'id' | 'createdAt' | 'createdBy' | 'updatedBy'>,
    userId: string,
    /** refetch: false이면 저장 후 그 달을 다시 읽지 않는다(일괄 가져오기가 끝에 한 번만 읽는다) */
    options?: { refetch?: boolean }
  ) => Promise<string>
  /** 수정 후 transactionId를 돌려준다. 날짜가 다른 달로 바뀌면 새 ID */
  updateTransaction: (
    id: string,
    transaction: Partial<Transaction>,
    userId: string
  ) => Promise<string>
  deleteTransaction: (id: string) => Promise<void>
}

/**
 * 캐시의 거래(평문)에 수정 내용을 반영한다. API가 저장하는 규칙과 맞춘다:
 * id·ledgerId·createdAt·createdBy는 바꾸지 않고, 결제수단·메모의 빈 값은 지운다
 */
export function applyTransactionUpdate(
  current: Transaction,
  updates: Partial<Transaction>,
  newId: string,
  userId: string
): Transaction {
  const rest: Partial<Transaction> = { ...updates }
  for (const field of ['id', 'ledgerId', 'createdAt', 'createdBy'] as const) delete rest[field]
  // undefined인 필드는 저장할 때도 건드리지 않으므로 캐시에서도 기존 값을 둔다
  const defined = Object.fromEntries(
    Object.entries(rest).filter(([, value]) => value !== undefined)
  ) as Partial<Transaction>
  const next: Transaction = { ...current, ...defined, id: newId, updatedBy: userId }
  for (const field of ['paymentMethod1', 'paymentMethod2', 'memo'] as const) {
    if (field in defined && !defined[field]) next[field] = undefined
  }
  if (next.description == null) next.description = ''
  if (!(next.date instanceof Date)) next.date = new Date(next.date)
  return next
}

// 가계부의 암호화 키 가져오기
function getEncryptionKey(ledgerId: string): string | undefined {
  const ledgers = useLedgerStore.getState().ledgers
  const ledger = ledgers.find((l) => l.id === ledgerId)
  return ledger?.encryptionKey
}

/**
 * 쓰기로 영향받은 달을 표시한다. 서버 쓰기 요청이 끝난 뒤(성공·실패 모두) 부른다:
 * 실패해도 서버에 반영됐을 수 있으므로 그 달을 다시 읽게 하는 편이 안전하다(추가 읽기는 그 달뿐).
 * 쓰기 전에 표시하면 그 사이 시작한 검색 읽기가 쓰기 전 데이터를 최신으로 캐시할 수 있어 끝난 뒤에 표시한다
 */
function markMonthsWritten(
  set: (fn: (state: TransactionState) => Partial<TransactionState>) => void,
  ledgerId: string,
  monthKeys: (string | null | undefined)[]
) {
  set((state) => {
    const rev = state.writeRevision + 1
    const monthWriteRevision = { ...state.monthWriteRevision }
    for (const monthKey of monthKeys) {
      if (monthKey) monthWriteRevision[monthWriteKey(ledgerId, monthKey)] = rev
    }
    return { writeRevision: rev, monthWriteRevision }
  })
}

/** 진행 중인 월 조회(키: loadingKey). 같은 달을 동시에 부른 쪽이 같은 결과를 받게 한다 */
const monthInflight = new Map<string, Promise<boolean>>()

export const useTransactionStore = create<TransactionState>((set, get) => ({
  transactions: {},
  loading: {},
  error: null,
  lastFetched: {},
  writeRevision: 0,
  monthWriteRevision: {},

  // 거래내역 조회 (최근 12개월)
  fetchTransactions: async (ledgerId: string) => {
    if (!ledgerId) return

    // 이미 로딩 중이면 스킵
    const { loading } = get()
    if (loading[ledgerId]) return

    set((state) => ({
      loading: { ...state.loading, [ledgerId]: true },
      error: null,
    }))

    try {
      let transactions = await getTransactionsByLedger(ledgerId)

      // 복호화
      const encryptionKey = getEncryptionKey(ledgerId)
      if (encryptionKey) {
        transactions = await decryptTransactions(transactions, encryptionKey)
      }

      set((state) => ({
        transactions: { ...state.transactions, [ledgerId]: transactions },
        loading: { ...state.loading, [ledgerId]: false },
        lastFetched: { ...state.lastFetched, [ledgerId]: Date.now() },
        error: null,
      }))
    } catch (error) {
      console.error('거래내역 조회 실패:', error)
      set((state) => ({
        loading: { ...state.loading, [ledgerId]: false },
        error: error instanceof Error ? error.message : '거래내역 조회 실패',
      }))
    }
  },

  // 특정 월의 거래내역 조회
  fetchTransactionsByMonth: async (ledgerId: string, year: number, month: number) => {
    if (!ledgerId) return false

    const loadingKey = `${ledgerId}_${year}-${month}`
    const inflight = monthInflight.get(loadingKey)
    if (inflight) return inflight
    const request = (async (): Promise<boolean> => {
      set((state) => ({
        loading: { ...state.loading, [loadingKey]: true },
        error: null,
      }))

      try {
        let monthTransactions = await getTransactionsByLedgerAndMonth(ledgerId, year, month)

        // 복호화
        const encryptionKey = getEncryptionKey(ledgerId)
        if (encryptionKey) {
          monthTransactions = await decryptTransactions(monthTransactions, encryptionKey)
        }

        // 기존 거래내역과 병합 (같은 월의 거래는 교체)
        set((state) => {
          const existing = state.transactions[ledgerId] || []
          const otherMonths = existing.filter(
            (t) => t.date.getFullYear() !== year || t.date.getMonth() !== month - 1
          )
          const merged = [...otherMonths, ...monthTransactions].sort(
            (a, b) => b.date.getTime() - a.date.getTime()
          )

          return {
            transactions: { ...state.transactions, [ledgerId]: merged },
            loading: { ...state.loading, [loadingKey]: false },
            lastFetched: { ...state.lastFetched, [ledgerId]: Date.now() },
            error: null,
          }
        })
        return true
      } catch (error) {
        console.error('거래내역 조회 실패:', error)
        set((state) => ({
          loading: { ...state.loading, [loadingKey]: false },
          error: error instanceof Error ? error.message : '거래내역 조회 실패',
        }))
        return false
      }
    })()
    monthInflight.set(loadingKey, request)
    try {
      return await request
    } finally {
      monthInflight.delete(loadingKey)
    }
  },

  // 여러 월의 거래내역 조회
  fetchTransactionsByMonths: async (ledgerId: string, monthKeys: string[]) => {
    if (!ledgerId || monthKeys.length === 0) return

    const loadingKey = `${ledgerId}_${monthKeys.join(',')}`
    const { loading } = get()
    if (loading[loadingKey]) return

    set((state) => ({
      loading: { ...state.loading, [loadingKey]: true },
      error: null,
    }))

    try {
      let transactions = await getTransactionsByLedgerAndMonths(ledgerId, monthKeys)

      // 복호화
      const encryptionKey = getEncryptionKey(ledgerId)
      if (encryptionKey) {
        transactions = await decryptTransactions(transactions, encryptionKey)
      }

      set((state) => ({
        transactions: { ...state.transactions, [ledgerId]: transactions },
        loading: { ...state.loading, [loadingKey]: false },
        lastFetched: { ...state.lastFetched, [ledgerId]: Date.now() },
        error: null,
      }))
    } catch (error) {
      console.error('거래내역 조회 실패:', error)
      set((state) => ({
        loading: { ...state.loading, [loadingKey]: false },
        error: error instanceof Error ? error.message : '거래내역 조회 실패',
      }))
    }
  },

  // 거래내역 추가
  addTransaction: async (transaction, userId, options) => {
    try {
      // 암호화
      const encryptionKey = getEncryptionKey(transaction.ledgerId)
      const dataToSave = encryptionKey
        ? await encryptTransaction(transaction, encryptionKey)
        : transaction

      const monthKey = transactionMonthKey(transaction.date)
      let transactionId: string
      try {
        transactionId = await createTransaction(dataToSave, userId)
      } finally {
        markMonthsWritten(set, transaction.ledgerId, [monthKey])
      }
      console.log('거래내역 생성 완료:', transactionId)

      // 생성 후 해당 월의 거래내역 다시 조회
      if (options?.refetch !== false) {
        const date =
          transaction.date instanceof Date ? transaction.date : new Date(transaction.date)
        const year = date.getFullYear()
        const month = date.getMonth() + 1
        await get().fetchTransactionsByMonth(transaction.ledgerId, year, month)
      }

      return transactionId
    } catch (error) {
      console.error('거래내역 생성 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '거래내역 생성 실패'
      set({ error: errorMessage })
      throw error
    }
  },

  // 거래내역 수정
  updateTransaction: async (id, updates, userId) => {
    try {
      // ledgerId 찾기
      const { transactions } = get()
      const ledgerId = Object.keys(transactions).find((lid) =>
        transactions[lid]?.some((t) => t.id === id)
      )

      if (!ledgerId) {
        throw new Error('Ledger ID not found for transaction update')
      }

      // 암호화
      const encryptionKey = getEncryptionKey(ledgerId)
      const dataToSave = encryptionKey
        ? await encryptTransactionUpdate(updates, encryptionKey)
        : updates

      // 월 이동이면 옛 달(ID의 달)과 새 달(바뀐 날짜의 달) 모두 바뀐다
      const fromMonth = monthKeyFromTransactionId(id)
      const toMonth = updates.date ? transactionMonthKey(updates.date) : null
      let newId: string
      try {
        newId = await updateTransactionById(ledgerId, id, dataToSave, userId)
      } finally {
        markMonthsWritten(set, ledgerId, [fromMonth, toMonth])
      }

      // 캐시 갱신: 저장한 값(평문)으로 해당 거래를 바꾼다. 달이 바뀌면 옛 달에서 빠지고
      // 새 ID로 새 달에 들어간다. 다시 조회하지 않으므로 추가 읽기가 없다
      set((state) => {
        const list = state.transactions[ledgerId] || []
        const current = list.find((t) => t.id === id)
        if (!current) return state
        const next = applyTransactionUpdate(current, updates, newId, userId)
        const merged = [...list.filter((t) => t.id !== id), next].sort(
          (a, b) => b.date.getTime() - a.date.getTime()
        )
        return { transactions: { ...state.transactions, [ledgerId]: merged } }
      })

      return newId
    } catch (error) {
      console.error('거래내역 수정 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '거래내역 수정 실패'
      set({ error: errorMessage })
      throw error
    }
  },

  // 거래내역 삭제
  deleteTransaction: async (id) => {
    try {
      // 삭제 전에 ledgerId와 날짜 찾기
      const { transactions } = get()
      const ledgerId = Object.keys(transactions).find((lid) =>
        transactions[lid]?.some((t) => t.id === id)
      )

      if (!ledgerId) {
        throw new Error('Ledger ID not found for transaction deletion')
      }

      const transaction = transactions[ledgerId]?.find((t) => t.id === id)
      const monthKey = transaction
        ? `${transaction.date.getFullYear()}-${String(transaction.date.getMonth() + 1).padStart(2, '0')}`
        : null

      try {
        await deleteTransactionById(ledgerId, id)
      } finally {
        // 문서 경로의 달은 ID가 정한다(캐시의 날짜보다 정확)
        markMonthsWritten(set, ledgerId, [monthKeyFromTransactionId(id) ?? monthKey])
      }

      // 삭제 후 해당 월의 거래내역 다시 조회
      if (monthKey) {
        const [year, month] = monthKey.split('-').map(Number)
        await get().fetchTransactionsByMonth(ledgerId, year, month)
      } else {
        await get().fetchTransactions(ledgerId)
      }
    } catch (error) {
      console.error('거래내역 삭제 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '거래내역 삭제 실패'
      set({ error: errorMessage })
      throw error
    }
  },
}))
