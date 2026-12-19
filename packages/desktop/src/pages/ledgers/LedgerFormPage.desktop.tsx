import { useParams } from 'react-router-dom'
import { LedgersPageDesktop } from './LedgersPage.desktop'

/**
 * 옛 주소 호환(ledgerNew, ledgerEdit). 별도 폼 화면 없이 가계부 관리 목록 위에
 * 만들기 다이얼로그(/ledgers/new) 또는 수정 드로어(/ledgers/:ledgerId/edit)를 열어 보인다.
 * 수정 주소의 권한(owner만)은 라우트 가드가 막는다
 */
export function LedgerFormPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  return ledgerId ? (
    <LedgersPageDesktop key={`edit-${ledgerId}`} initial={{ editId: ledgerId }} />
  ) : (
    <LedgersPageDesktop key="new" initial={{ create: true }} />
  )
}
