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
import { fetchedMonths, hasMonthData, MONTH_CACHE_TTL_MS } from './fetchedMonths'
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
  /**
   * 수정 후 transactionId를 돌려준다. 날짜가 다른 달로 바뀌면 새 ID.
   * ledgerId는 호출하는 쪽이 넘긴다(스토어 캐시에 없는 거래, 예: 검색 결과도 수정할 수 있다)
   */
  updateTransaction: (
    ledgerId: string,
    id: string,
    transaction: Partial<Transaction>,
    userId: string
  ) => Promise<string>
  /** ledgerId는 호출하는 쪽이 넘긴다(스토어 캐시에 없는 거래도 삭제할 수 있다) */
  deleteTransaction: (ledgerId: string, id: string) => Promise<void>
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

/**
 * 화면이 이미 조회한 달(fetchedMonths 기록이 TTL 안에 있는 달)만 다시 읽는다.
 * 캐시에 없던 거래를 수정해 그 달 목록을 로컬로 고칠 수 없을 때 쓴다(월 이동으로 새 달에 들어간 거래 등).
 * 기록이 없거나 TTL이 지난 달은 화면이 열릴 때 어차피 다시 읽으므로 기록만 지운다.
 * 읽기: 해당하는 달마다 거래 월 1개(최대 2개). 다시 읽기에 실패해도 쓰기는 끝났으므로 던지지 않고 기록을 지운다
 */
async function refreshFetchedMonths(
  get: () => TransactionState,
  ledgerId: string,
  monthKeys: (string | null | undefined)[]
) {
  const unique = Array.from(new Set(monthKeys.filter((m): m is string => !!m)))
  for (const monthKey of unique) {
    const key = monthWriteKey(ledgerId, monthKey)
    const entry = fetchedMonths.get(key)
    if (!entry) continue
    if (Date.now() - entry.at >= MONTH_CACHE_TTL_MS) {
      fetchedMonths.delete(key)
      continue
    }
    const [year, month] = monthKey.split('-').map(Number)
    const ok = await get().fetchTransactionsByMonth(ledgerId, year, month)
    if (!ok) {
      fetchedMonths.delete(key)
      continue
    }
    const state = get()
    fetchedMonths.set(key, {
      at: Date.now(),
      storeStamp: state.lastFetched[ledgerId],
      hadData: hasMonthData(state.transactions[ledgerId] ?? [], year, month),
    })
  }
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
      // 가계부를 모르면 암호화 키 유무도 알 수 없다. 평문 저장을 막으려고 쓰기 전에 멈춘다
      // (키가 없는 옛 가계부는 기존처럼 평문으로 저장한다)
      const ledger = useLedgerStore.getState().ledgers.find((l) => l.id === transaction.ledgerId)
      if (!ledger) {
        throw new Error('Ledger not loaded for transaction create')
      }

      // 암호화
      const encryptionKey = ledger.encryptionKey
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
  updateTransaction: async (ledgerId, id, updates, userId) => {
    try {
      const fromMonth = monthKeyFromTransactionId(id)
      if (!ledgerId || !fromMonth) {
        throw new Error('Invalid ledgerId or transactionId for transaction update')
      }
      // 가계부를 모르면 암호화 키 유무도 알 수 없다. 평문 저장을 막으려고 쓰기 전에 멈춘다
      const ledger = useLedgerStore.getState().ledgers.find((l) => l.id === ledgerId)
      if (!ledger) {
        throw new Error('Ledger not loaded for transaction update')
      }

      // 암호화
      const encryptionKey = ledger.encryptionKey
      const dataToSave = encryptionKey
        ? await encryptTransactionUpdate(updates, encryptionKey)
        : updates

      // 월 이동이면 옛 달(ID의 달)과 새 달(바뀐 날짜의 달) 모두 바뀐다
      const toMonth = updates.date ? transactionMonthKey(updates.date) : null
      let newId: string
      try {
        newId = await updateTransactionById(ledgerId, id, dataToSave, userId)
      } finally {
        markMonthsWritten(set, ledgerId, [fromMonth, toMonth])
      }

      // 캐시 갱신: 저장한 값(평문)으로 해당 거래를 바꾼다. 달이 바뀌면 옛 달에서 빠지고
      // 새 ID로 새 달에 들어간다. 다시 조회하지 않으므로 추가 읽기가 없다
      const cached = get().transactions[ledgerId]?.some((t) => t.id === id)
      if (cached) {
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
      } else {
        // 캐시에 없던 거래(검색 결과 등)는 로컬로 고칠 원본이 없다. 화면이 이미 조회한 달만 다시 읽는다
        await refreshFetchedMonths(get, ledgerId, [fromMonth, toMonth])
      }

      return newId
    } catch (error) {
      console.error('거래내역 수정 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '거래내역 수정 실패'
      set({ error: errorMessage })
      throw error
    }
  },

  // 거래내역 삭제
  deleteTransaction: async (ledgerId, id) => {
    try {
      // 문서 경로의 달은 ID가 정한다
      const monthKey = monthKeyFromTransactionId(id)
      if (!ledgerId || !monthKey) {
        throw new Error('Invalid ledgerId or transactionId for transaction deletion')
      }

      try {
        await deleteTransactionById(ledgerId, id)
      } finally {
        markMonthsWritten(set, ledgerId, [monthKey])
      }

      // 캐시에서 빼기만 한다(다시 조회하지 않음). 캐시에 없던 거래면 바뀌는 것이 없다
      set((state) => {
        const list = state.transactions[ledgerId]
        if (!list?.some((t) => t.id === id)) return state
        return {
          transactions: { ...state.transactions, [ledgerId]: list.filter((t) => t.id !== id) },
        }
      })
    } catch (error) {
      console.error('거래내역 삭제 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '거래내역 삭제 실패'
      set({ error: errorMessage })
      throw error
    }
  },
}))
