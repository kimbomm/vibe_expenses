import { useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ErrorPage } from '@vibe/ui-mobile/ErrorPage'
import { ROUTES } from '@vibe/core/config/routes'
import { useCurrentLedger } from '../../widgets/layout/main-layout/model/useCurrentLedger'
import { useGoBack } from '../../widgets/layout/main-layout/model/useGoBack'

interface NoAccessPageMobileProps {
  /**
   * no-ledger: 멤버가 아닌 가계부 주소(내보내진 뒤 포함), insufficient: 멤버지만 이 화면에 필요한 권한이 없음
   * (예: 보기 전용 멤버가 주소창으로 입력 화면을 연 경우)
   */
  reason: 'no-ledger' | 'insufficient'
}

/** 권한 없음. 입력 UI는 렌더하지 않고 다음 행동만 준다 */
export function NoAccessPageMobile({ reason }: NoAccessPageMobileProps) {
  const navigate = useNavigate()
  const { currentLedgerId } = useCurrentLedger()
  const goBack = useGoBack(currentLedgerId)
  const home = currentLedgerId ? ROUTES.dashboard({ ledgerId: currentLedgerId }) : ROUTES.ledgers()

  if (reason === 'no-ledger') {
    return (
      <ErrorPage
        icon={<Lock className="h-9 w-9" aria-hidden="true" />}
        title="이 가계부를 볼 권한이 없어요"
        description="초대를 받은 가계부만 열 수 있어요. 가계부 주인에게 초대를 요청하거나 다른 가계부로 바꿔 보세요."
        actions={
          <>
            <Button block onClick={() => navigate(ROUTES.ledgers(), { replace: true })}>
              가계부 바꾸기
            </Button>
            <Button block variant="secondary" onClick={() => navigate(home, { replace: true })}>
              홈으로
            </Button>
          </>
        }
      />
    )
  }

  return (
    <ErrorPage
      icon={<Lock className="h-9 w-9" aria-hidden="true" />}
      title="이 화면을 열 권한이 없어요"
      description="보기 전용 멤버는 입력하거나 고칠 수 없어요. 가계부 주인에게 편집 권한을 요청해 보세요."
      actions={
        <>
          <Button block onClick={goBack}>
            돌아가기
          </Button>
          <Button block variant="secondary" onClick={() => navigate(home, { replace: true })}>
            홈으로
          </Button>
        </>
      }
    />
  )
}
