/**
 * 거래내역 일괄 추가 로직
 */

import type { ValidatedTransaction } from './transactionValidator'
import { runSequentialAdd, type SequentialAddOutcome } from './sequentialAdd'
import { monthKeyOf } from '../export/exportPeriod'
import { useTransactionStore } from '../../entities/transaction/model/store'
import { useAuthStore } from '../../entities/user/model/store'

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
