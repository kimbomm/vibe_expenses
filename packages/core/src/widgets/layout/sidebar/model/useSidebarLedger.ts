import { useLocation, useParams } from 'react-router-dom'
import { usePrefetchLedgerCategories } from '../../../../hooks/usePrefetchLedgerCategories'

export function useSidebarLedger() {
  const location = useLocation()
  const params = useParams<{ ledgerId?: string }>()
  const ledgerIdFromPath = location.pathname.match(/\/ledgers\/([^/]+)/)?.[1]
  const fallbackLedgerId =
    typeof window !== 'undefined' ? localStorage.getItem('lastLedgerId') : null
  const effectiveLedgerId = params.ledgerId || ledgerIdFromPath || fallbackLedgerId

  // 사이드바는 두 셸 레이아웃에 항상 마운트되므로 여기서 카테고리를 미리 불러온다
  usePrefetchLedgerCategories(effectiveLedgerId)

  return { effectiveLedgerId }
}
