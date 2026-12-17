import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { openTransactionDrawer } from '../../features/transaction-create/model/transactionDrawerStore'
import { parseMonthFromTransactionId } from '../../features/transaction-create/lib/transactionDraft'
import { ScreenLoading } from '../../shared/ScreenLoading'

/**
 * 옛 주소(`…/transactions/new`, `…/transactions/:id/edit`)로 들어왔을 때의 입구.
 * PC는 거래 입력을 드로어로 하므로 화면이 따로 없다. 거래 내역으로 옮겨 가서 드로어를 연다.
 * 권한(owner·editor)은 라우터의 LedgerRouteGuard가 먼저 확인한다
 */
export function TransactionFormPageDesktop() {
  const { ledgerId, transactionId } = useParams<{ ledgerId: string; transactionId?: string }>()
  const navigate = useNavigate()

  useEffect(() => {
    if (!ledgerId) return
    let cancelled = false
    const list = ROUTES.transactions({ ledgerId })

    const run = async () => {
      if (!transactionId) {
        navigate(list, { replace: true })
        openTransactionDrawer({ ledgerId })
        return
      }

      // 거래 ID에 달이 들어 있어 그 달만 읽는다. 이미 불러온 거래면 읽지 않는다
      const store = useTransactionStore
      const find = () =>
        store.getState().transactions[ledgerId]?.find((t) => t.id === transactionId)
      let found = find()
      if (!found) {
        const month = parseMonthFromTransactionId(transactionId)
        if (month) {
          await store.getState().fetchTransactionsByMonth(ledgerId, month.year, month.month)
          // 같은 달을 이미 읽는 중이면 위 호출은 바로 돌아온다. 끝날 때까지 기다린다
          const loadingKey = `${ledgerId}_${month.year}-${month.month}`
          if (store.getState().loading[loadingKey]) {
            await new Promise<void>((resolve) => {
              const unsubscribe = store.subscribe((state) => {
                if (state.loading[loadingKey]) return
                unsubscribe()
                resolve()
              })
            })
          }
          found = find()
        }
      }
      if (cancelled) return
      navigate(list, { replace: true })
      if (found) openTransactionDrawer({ ledgerId, transaction: found })
      else showToast('거래를 찾을 수 없어요. 삭제됐거나 주소가 맞지 않아요', { tone: 'error' })
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [ledgerId, transactionId, navigate])

  return <ScreenLoading />
}
