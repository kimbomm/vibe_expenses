import {
  type DocumentData,
  collection,
  doc,
  addDoc,
  writeBatch,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore'
import { db } from '../../../firebase/config'
import type { Transaction } from '../model/types'

// Firestore의 Timestamp를 Date로 변환
function timestampToDate(timestamp: Timestamp | Date | null | undefined): Date {
  if (!timestamp) return new Date()
  if (timestamp instanceof Date) return timestamp
  return timestamp.toDate()
}

// 날짜에서 YYYY-MM 형식의 월 키 생성
function getMonthKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

// transactionId에서 월 키 추출 (형식: {YYYY-MM}_{autoId})
function extractMonthKeyFromId(transactionId: string): string | null {
  const match = transactionId.match(/^(\d{4}-\d{2})_/)
  return match ? match[1] : null
}

// Firestore 문서를 Transaction 타입으로 변환
function convertFirestoreTransaction(
  docId: string,
  data: DocumentData,
  ledgerId: string
): Transaction {
  return {
    id: docId,
    ledgerId,
    type: data.type,
    amount: data.amount,
    date: timestampToDate(data.date),
    category1: data.category1,
    category2: data.category2,
    paymentMethod1: data.paymentMethod1 || undefined,
    paymentMethod2: data.paymentMethod2 || undefined,
    description: data.description || '',
    memo: data.memo || undefined,
    createdAt: timestampToDate(data.createdAt),
    createdBy: data.createdBy,
    updatedBy: data.updatedBy || undefined,
  }
}

/**
 * 특정 월의 거래내역 조회
 * 경로: ledgers/{ledgerId}/transactions/{YYYY-MM}/items/{autoId}
 */
export async function getTransactionsByLedgerAndMonth(
  ledgerId: string,
  year: number,
  month: number
): Promise<Transaction[]> {
  try {
    const monthKey = `${year}-${String(month).padStart(2, '0')}`
    // 5개 세그먼트: ledgers / {ledgerId} / transactions / {monthKey} / items
    const transactionsRef = collection(db, 'ledgers', ledgerId, 'transactions', monthKey, 'items')
    const q = query(transactionsRef, orderBy('date', 'desc'))

    const querySnapshot = await getDocs(q)
    const transactions: Transaction[] = []
    querySnapshot.forEach((doc) => {
      // transactionId는 {monthKey}_{autoId} 형식
      const fullId = `${monthKey}_${doc.id}`
      transactions.push(convertFirestoreTransaction(fullId, doc.data(), ledgerId))
    })

    return transactions
  } catch (error) {
    console.error('거래내역 조회 실패:', error)
    throw error
  }
}

/**
 * 여러 월의 거래내역 조회
 */
export async function getTransactionsByLedgerAndMonths(
  ledgerId: string,
  monthKeys: string[]
): Promise<Transaction[]> {
  try {
    const promises = monthKeys.map(async (monthKey) => {
      try {
        const [year, month] = monthKey.split('-').map(Number)
        const transactions = await getTransactionsByLedgerAndMonth(ledgerId, year, month)
        console.log(`월 ${monthKey} 조회 완료: ${transactions.length}개`)
        return transactions
      } catch (error) {
        console.error(`월 ${monthKey} 조회 실패:`, error)
        // 개별 월 조회 실패해도 계속 진행 (빈 배열 반환)
        return []
      }
    })

    const results = await Promise.all(promises)
    // 모든 결과를 합치고 날짜순으로 정렬
    const allTransactions = results.flat().sort((a, b) => b.date.getTime() - a.date.getTime())
    console.log(`전체 조회 완료: ${allTransactions.length}개 거래내역`)
    return allTransactions
  } catch (error) {
    console.error('거래내역 조회 실패:', error)
    throw error
  }
}

/**
 * 가계부별 거래내역 조회 (모든 월)
 * 주의: 이 함수는 모든 월을 조회하므로 비용이 높을 수 있습니다.
 * 가능하면 특정 월만 조회하는 함수를 사용하세요.
 */
export async function getTransactionsByLedger(ledgerId: string): Promise<Transaction[]> {
  try {
    // 모든 월을 조회하기 위해 컬렉션 그룹 쿼리 사용
    // 하지만 서브컬렉션 구조에서는 직접 조회가 어려우므로
    // 최근 12개월만 조회하는 것을 권장
    const now = new Date()
    const monthKeys: string[] = []

    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      monthKeys.push(getMonthKey(date))
    }

    return getTransactionsByLedgerAndMonths(ledgerId, monthKeys)
  } catch (error) {
    console.error('거래내역 조회 실패:', error)
    throw error
  }
}

/**
 * [이전 방식] 가계부의 모든 거래 월 목록 조회 (호출당 약 74회 읽기)
 * 새 내보내기는 쓰지 않는다. 옛 DateFilterSelector 전용이며 PR-12에서 옛 화면과 함께 제거
 * ledgers/{ledgerId}/transactions 서브컬렉션의 문서 ID 목록 반환
 *
 * 주의: Firestore 서브컬렉션 구조에서 부모 문서가 없으면 조회되지 않을 수 있습니다.
 * 이 경우 빈 배열을 반환하거나, Store의 기존 데이터에서 월 목록을 추출하는 것을 고려하세요.
 */
export async function getTransactionMonthKeys(ledgerId: string): Promise<string[]> {
  try {
    const transactionsRef = collection(db, 'ledgers', ledgerId, 'transactions')
    const snapshot = await getDocs(transactionsRef)
    const monthKeySet = new Set(snapshot.docs.map((doc) => doc.id))
    console.log(
      'getTransactionMonthKeys - Firestore에서 조회된 월 문서 목록:',
      Array.from(monthKeySet)
    )

    // 주의: transactions/{YYYY-MM} 부모 문서는 일부 월만 존재할 수 있으므로
    // 실제 items 데이터 기준으로 최근 월 범위를 추가 스캔하여 병합한다.
    const now = new Date()
    const monthKeysToTry: string[] = []
    for (let i = 0; i < 36; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const year = date.getFullYear()
      const month = date.getMonth() + 1
      monthKeysToTry.push(`${year}-${String(month).padStart(2, '0')}`)
    }

    const scanResults = await Promise.all(
      monthKeysToTry.map(async (monthKey) => {
        try {
          const [year, month] = monthKey.split('-').map(Number)
          const transactions = await getTransactionsByLedgerAndMonth(ledgerId, year, month)
          return transactions.length > 0 ? monthKey : null
        } catch {
          return null
        }
      })
    )

    scanResults.forEach((key) => {
      if (key) monthKeySet.add(key)
    })

    let monthKeys = Array.from(monthKeySet).sort()
    console.log('getTransactionMonthKeys - 병합된 월 목록:', monthKeys)

    // 여전히 빈 배열이면 Store에서 추출 시도
    if (monthKeys.length === 0) {
      console.warn('실제 데이터가 있는 월을 찾지 못했습니다. Store에서 월 목록을 추출합니다.')
      const { useTransactionStore } = await import('../model/store')
      const { getMonthKey } = await import('../../../lib/export/dateUtils')

      const storeTransactions = useTransactionStore.getState().transactions[ledgerId] || []
      if (storeTransactions.length > 0) {
        const monthSet = new Set<string>()
        storeTransactions.forEach((t) => {
          monthSet.add(getMonthKey(t.date))
        })
        monthKeys = Array.from(monthSet).sort()
        console.log('getTransactionMonthKeys - Store에서 추출된 월 목록:', monthKeys)
      }
    }

    return monthKeys
  } catch (error) {
    console.error('거래 월 목록 조회 실패:', error)

    // 에러 발생 시에도 Store에서 추출 시도
    try {
      const { useTransactionStore } = await import('../model/store')
      const { getMonthKey } = await import('../../../lib/export/dateUtils')

      const storeTransactions = useTransactionStore.getState().transactions[ledgerId] || []
      if (storeTransactions.length > 0) {
        const monthSet = new Set<string>()
        storeTransactions.forEach((t) => {
          monthSet.add(getMonthKey(t.date))
        })
        const storeMonthKeys = Array.from(monthSet).sort()
        console.log('getTransactionMonthKeys - 에러 후 Store에서 추출된 월 목록:', storeMonthKeys)
        return storeMonthKeys
      }
    } catch (storeError) {
      console.error('Store에서 월 목록 추출 실패:', storeError)
    }

    throw error
  }
}

/**
 * 특정 거래내역 조회
 * transactionId 형식: {YYYY-MM}_{autoId}
 * 경로: ledgers/{ledgerId}/transactions/{YYYY-MM}/items/{autoId}
 */
export async function getTransactionById(
  ledgerId: string,
  transactionId: string
): Promise<Transaction | null> {
  try {
    const monthKey = extractMonthKeyFromId(transactionId)
    if (!monthKey) {
      console.error('Invalid transactionId format:', transactionId)
      return null
    }

    // transactionId에서 월 키 제거하여 실제 문서 ID 추출
    const docId = transactionId.replace(`${monthKey}_`, '')
    // 6개 세그먼트: ledgers / {ledgerId} / transactions / {monthKey} / items / {docId}
    const transactionRef = doc(db, 'ledgers', ledgerId, 'transactions', monthKey, 'items', docId)
    const transactionSnap = await getDoc(transactionRef)

    if (!transactionSnap.exists()) {
      return null
    }

    return convertFirestoreTransaction(transactionId, transactionSnap.data(), ledgerId)
  } catch (error) {
    console.error('거래내역 조회 실패:', error)
    throw error
  }
}

/**
 * 거래내역 생성
 * 반환되는 transactionId 형식: {YYYY-MM}_{autoId}
 * 경로: ledgers/{ledgerId}/transactions/{YYYY-MM}/items/{autoId}
 */
export async function createTransaction(
  transaction: Omit<Transaction, 'id' | 'createdAt' | 'createdBy' | 'updatedBy'>,
  userId: string
): Promise<string> {
  try {
    const date =
      transaction.date instanceof Date ? transaction.date : timestampToDate(transaction.date)
    const monthKey = getMonthKey(date)

    // 서브컬렉션 경로: ledgers/{ledgerId}/transactions/{YYYY-MM}/items
    const transactionsRef = collection(
      db,
      'ledgers',
      transaction.ledgerId,
      'transactions',
      monthKey,
      'items'
    )

    const transactionData = {
      type: transaction.type,
      amount: transaction.amount,
      date: date,
      category1: transaction.category1,
      category2: transaction.category2,
      paymentMethod1: transaction.paymentMethod1 || null,
      paymentMethod2: transaction.paymentMethod2 || null,
      description: transaction.description || '',
      memo: transaction.memo || null,
      createdAt: serverTimestamp(),
      createdBy: userId,
    }

    const docRef = await addDoc(transactionsRef, transactionData)
    // transactionId는 {monthKey}_{autoId} 형식
    return `${monthKey}_${docRef.id}`
  } catch (error) {
    console.error('거래내역 생성 실패:', error)
    throw error
  }
}

// 문서에 쓰지 않는 필드. id·ledgerId는 경로로 정해지고(D3), createdAt·createdBy는 생성 시에만 쓴다
const NON_WRITABLE_FIELDS = ['id', 'ledgerId', 'createdAt', 'createdBy'] as const

// 결제수단·메모: undefined면 필드를 건드리지 않고, 빈 값이면 null로 지운다
const NULLABLE_FIELDS = ['paymentMethod1', 'paymentMethod2', 'memo'] as const

function normalizeUpdateFields(data: Record<string, unknown>): Record<string, unknown> {
  const result = { ...data }
  for (const field of NON_WRITABLE_FIELDS) delete result[field]
  for (const field of NULLABLE_FIELDS) {
    if (result[field] === undefined) delete result[field]
    else if (result[field] === null || result[field] === '') result[field] = null
  }
  // 내역(설명)은 선택 항목이다. 빈 값은 빈 문자열로 저장한다(필드는 항상 존재)
  if ('description' in result && (result.description === undefined || result.description === null))
    delete result.description
  return result
}

/**
 * 거래내역 수정
 * transactionId 형식: {YYYY-MM}_{autoId}
 * 날짜가 다른 달로 바뀌면 문서를 새 월 경로로 옮긴다. 옛 문서 삭제와 새 문서 생성은
 * 한 번의 writeBatch로 커밋되어 중간에 실패해도 두 문서가 함께 남지 않는다(D1).
 *
 * @returns 수정 후의 transactionId. 같은 달이면 입력과 같고, 달이 바뀌면 새 ID(D2)
 */
export async function updateTransactionById(
  ledgerId: string,
  transactionId: string,
  updates: Partial<Omit<Transaction, 'id' | 'createdAt' | 'createdBy'>>,
  userId: string
): Promise<string> {
  try {
    const monthKey = extractMonthKeyFromId(transactionId)
    if (!monthKey) {
      throw new Error('Invalid transactionId format')
    }

    // transactionId에서 월 키 제거하여 실제 문서 ID 추출
    const docId = transactionId.replace(`${monthKey}_`, '')
    const oldRef = doc(db, 'ledgers', ledgerId, 'transactions', monthKey, 'items', docId)

    const newDate = updates.date
      ? updates.date instanceof Date
        ? updates.date
        : timestampToDate(updates.date)
      : null
    const newMonthKey = newDate ? getMonthKey(newDate) : null

    const updateData = normalizeUpdateFields(updates as Record<string, unknown>)
    if (newDate) updateData.date = newDate

    if (!newMonthKey || newMonthKey === monthKey) {
      // 같은 월 내에서 수정
      await updateDoc(oldRef, { ...updateData, updatedBy: userId })
      return transactionId
    }

    // 다른 월로 이동: 기존 문서를 읽어 합친 뒤 batch 한 번으로 생성 + 삭제
    const oldSnap = await getDoc(oldRef)
    if (!oldSnap.exists()) {
      throw new Error('Transaction not found')
    }

    const merged: Record<string, unknown> = { ...oldSnap.data(), ...updateData }
    // 예전 수정(D3 이전)으로 문서에 들어간 id·ledgerId가 있으면 옮기면서 뺀다.
    // createdAt·createdBy는 원본 값을 그대로 유지한다
    delete merged.id
    delete merged.ledgerId

    const newRef = doc(collection(db, 'ledgers', ledgerId, 'transactions', newMonthKey, 'items'))
    const batch = writeBatch(db)
    batch.set(newRef, { ...merged, updatedBy: userId, updatedAt: serverTimestamp() })
    batch.delete(oldRef)
    await batch.commit()

    return `${newMonthKey}_${newRef.id}`
  } catch (error) {
    console.error('거래내역 수정 실패:', error)
    throw error
  }
}

/**
 * 거래내역 삭제
 * transactionId 형식: {YYYY-MM}_{autoId}
 * 경로: ledgers/{ledgerId}/transactions/{YYYY-MM}/items/{autoId}
 */
export async function deleteTransactionById(
  ledgerId: string,
  transactionId: string
): Promise<void> {
  try {
    const monthKey = extractMonthKeyFromId(transactionId)
    if (!monthKey) {
      throw new Error('Invalid transactionId format')
    }

    // transactionId에서 월 키 제거하여 실제 문서 ID 추출
    const docId = transactionId.replace(`${monthKey}_`, '')
    // 6개 세그먼트: ledgers / {ledgerId} / transactions / {monthKey} / items / {docId}
    const transactionRef = doc(db, 'ledgers', ledgerId, 'transactions', monthKey, 'items', docId)
    await deleteDoc(transactionRef)
  } catch (error) {
    console.error('거래내역 삭제 실패:', error)
    throw error
  }
}
