import { useLocation, useParams } from 'react-router-dom'

export function useSidebarLedger() {
  const location = useLocation()
  const params = useParams<{ ledgerId?: string }>()
  const ledgerIdFromPath = location.pathname.match(/\/ledgers\/([^/]+)/)?.[1]
  const fallbackLedgerId =
    typeof window !== 'undefined' ? localStorage.getItem('lastLedgerId') : null
  const effectiveLedgerId = params.ledgerId || ledgerIdFromPath || fallbackLedgerId

  return { effectiveLedgerId }
}
