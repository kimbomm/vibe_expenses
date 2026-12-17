import { useEffect } from 'react'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { usePermissionGuard } from '@vibe/core/hooks/usePermissionGuard'
import { useTransactionSheet } from '../../model/useTransactionSheet'
import { TransactionFormSheet } from './TransactionFormSheet'

/**
 * 셸 레이아웃에 한 번만 두는 거래 입력 시트 자리. `useTransactionSheet`로 열면 어느 화면에서든 뜬다.
 * 입력 권한(owner·editor)이 없으면 시트를 열지 않는다(진입점을 숨기는 것과 별개로 마지막 확인).
 */
export function TransactionSheetHost() {
  const request = useTransactionSheet((state) => state.request)
  const close = useTransactionSheet((state) => state.close)
  const ledgersLoaded = useLedgerStore((state) => state.lastFetched !== null)
  const guard = usePermissionGuard(request?.ledgerId, 'edit')

  // 가계부 목록을 받은 뒤에도 권한이 없으면 요청을 버린다
  useEffect(() => {
    if (request && ledgersLoaded && !guard.allowed) close()
  }, [request, ledgersLoaded, guard.allowed, close])

  if (!request || !guard.allowed) return null
  return <TransactionFormSheet key={request.id} request={request} onClose={close} />
}
