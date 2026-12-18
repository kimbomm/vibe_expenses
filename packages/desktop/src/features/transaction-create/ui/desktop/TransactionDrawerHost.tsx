import { lazy, Suspense } from 'react'
import { useTransactionDrawerStore } from '../../model/transactionDrawerStore'

// 드로어와 폼 코드는 처음 열 때 내려받는다(초기 로드에 넣지 않는다)
const TransactionDrawer = lazy(() => import('./TransactionDrawer'))

/** 셸 레이아웃에 한 번만 둔다. 요청이 있을 때만 드로어를 그린다 */
export function TransactionDrawerHost() {
  const request = useTransactionDrawerStore((s) => s.request)
  const close = useTransactionDrawerStore((s) => s.close)
  if (!request) return null
  return (
    <Suspense fallback={null}>
      <TransactionDrawer key={request.key} request={request} onClose={close} />
    </Suspense>
  )
}
