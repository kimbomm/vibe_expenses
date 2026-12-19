/**
 * 거래내역 일괄 추가 로직
 */

import type { ValidatedTransaction } from './transactionValidator'
import type { Transaction } from '../../types'
import { runSequentialAdd, type SequentialAddOutcome } from './sequentialAdd'
import { monthKeyOf } from '../export/exportPeriod'
import { useTransactionStore } from '../../entities/transaction/model/store'
import { useAuthStore } from '../../entities/user/model/store'

export interface ImportProgress {
  total: number
  processed: number
  success: number
  failed: number
  current?: string // 현재 처리 중인 항목
}

export interface ImportResult {
  success: number
  failed: number
  errors: Array<{ row: number; message: string }>
}

/**
 * 거래내역을 startIndex부터 순차 추가한다(시트·모달 공용 가져오기).
 * 저장은 기존 store.addTransaction 경로(암호화 포함)를 그대로 쓴다.
 * 건마다 그 달을 다시 읽지 않고, 끝(성공·실패·중단 모두)에 추가된 달만 한 번씩 다시 읽는다.
 * 실패하면 그 항목에서 멈추고 nextIndex를 돌려준다. 이어서 하려면 nextIndex를 startIndex로 다시 부른다
 */
export async function addTransactionsFrom(
  transactions: readonly ValidatedTransaction[],
  ledgerId: string,
  startIndex: number,
  options: {
    shouldStop?: () => boolean
    onProgress?: (added: number, total: number) => void
  } = {}
): Promise<SequentialAddOutcome> {
  const user = useAuthStore.getState().user
  if (!user) throw new Error('로그인이 필요합니다.')

  const { addTransaction } = useTransactionStore.getState()
  const outcome = await runSequentialAdd(
    transactions,
    startIndex,
    async (transaction) => {
      await addTransaction(
        {
          ledgerId,
          type: transaction.type,
          amount: transaction.amount,
          date: transaction.date,
          category1: transaction.category1,
          category2: transaction.category2,
          paymentMethod1: transaction.paymentMethod1,
          paymentMethod2: transaction.paymentMethod2,
          description: transaction.description,
          memo: transaction.memo,
        },
        user.uid,
        { refetch: false }
      )
    },
    options
  )

  // 이번 호출에서 추가된 달만 한 번씩 다시 읽어 화면 캐시를 맞춘다
  const months = new Set(
    transactions.slice(Math.max(startIndex, 0), outcome.nextIndex).map((t) => monthKeyOf(t.date))
  )
  for (const key of months) {
    const [year, month] = key.split('-').map(Number)
    await useTransactionStore.getState().fetchTransactionsByMonth(ledgerId, year, month)
  }
  return outcome
}

/**
 * [이전 방식] 거래내역 일괄 추가. 건마다 그 달을 다시 읽는다. PR-12에서 옛 훅과 함께 제거
 * 배치 처리 (100건 단위)
 */
export async function importTransactions(
  transactions: ValidatedTransaction[],
  ledgerId: string,
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportResult> {
  const user = useAuthStore.getState().user
  if (!user) {
    throw new Error('로그인이 필요합니다.')
  }

  const addTransaction = useTransactionStore.getState().addTransaction
  const total = transactions.length
  let processed = 0
  let success = 0
  const errors: Array<{ row: number; message: string }> = []

  // 배치 크기: 100건
  const BATCH_SIZE = 100

  for (let i = 0; i < transactions.length; i += BATCH_SIZE) {
    const batch = transactions.slice(i, i + BATCH_SIZE)

    // 배치 내에서 순차 처리 (Firestore batch write 제한 고려)
    for (const transaction of batch) {
      try {
        const transactionData: Omit<Transaction, 'id' | 'createdAt' | 'createdBy' | 'updatedBy'> = {
          ledgerId,
          type: transaction.type,
          amount: transaction.amount,
          date: transaction.date,
          category1: transaction.category1,
          category2: transaction.category2,
          paymentMethod1: transaction.paymentMethod1,
          paymentMethod2: transaction.paymentMethod2,
          description: transaction.description,
          memo: transaction.memo,
        }

        await addTransaction(transactionData, user.uid)
        success++

        processed++
        onProgress?.({
          total,
          processed,
          success,
          failed: errors.length,
          current: `${processed}/${total}`,
        })
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류'
        errors.push({
          row: i + batch.indexOf(transaction) + 2, // Excel 행 번호 (헤더 제외, 1-based)
          message: errorMessage,
        })

        processed++
        onProgress?.({
          total,
          processed,
          success,
          failed: errors.length,
          current: `${processed}/${total}`,
        })
      }
    }
  }

  return {
    success,
    failed: errors.length,
    errors,
  }
}
