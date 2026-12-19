import { useNavigate, useParams } from 'react-router-dom'
import { ImportTransactionModal } from '../../features/data-manage/ui/desktop/DataModals'
import { ROUTES } from '@vibe/core/config/routes'

/**
 * 옛 주소(/transactions/import). 같은 데이터 관리 모달을 열고, 닫으면 목록 화면으로 돌아간다.
 * 접근 권한은 router의 라우트 가드가 막는다(PR-12에서 라우트 정리)
 */
export function ImportTransactionPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  if (!ledgerId) return <div>가계부를 선택해주세요.</div>
  return (
    <ImportTransactionModal
      open
      ledgerId={ledgerId}
      onOpenChange={(open) => {
        if (!open) navigate(ROUTES.transactions({ ledgerId }), { replace: true })
      }}
    />
  )
}
