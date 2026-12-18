import { lazy, Suspense } from 'react'
import { useTransactionDetailStore } from '../../model/transactionDetailStore'

// 상세 드로어는 처음 열 때 내려받는다(초기 로드에 넣지 않는다)
const TransactionDetailDrawer = lazy(() => import('./TransactionDetailDrawer'))

/** 셸 레이아웃에 한 번만 둔다. 요청이 있을 때만 드로어를 그린다 */
export function TransactionDetailHost() {
  const request = useTransactionDetailStore((s) => s.request)
  const close = useTransactionDetailStore((s) => s.close)
  if (!request) return null
  return (
    <Suspense fallback={null}>
      <TransactionDetailDrawer key={request.key} request={request} onClose={close} />
    </Suspense>
  )
}
