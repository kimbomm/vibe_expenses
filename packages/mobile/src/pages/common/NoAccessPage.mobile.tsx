import { useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ErrorPage } from '@vibe/ui-mobile/ErrorPage'
import { ROUTES } from '@vibe/core/config/routes'
import { useCurrentLedger } from '../../widgets/layout/main-layout/model/useCurrentLedger'
import { useGoBack } from '../../widgets/layout/main-layout/model/useGoBack'

interface NoAccessPageMobileProps {
  /**
   * no-ledger: 멤버가 아닌 가계부 주소(내보내진 뒤 포함)
   * edit: 멤버지만 편집 권한이 필요한 화면(viewer가 주소창으로 입력·수정 경로를 연 경우)
   * manage: 가계부 주인만 열 수 있는 화면(가계부 수정)
   */
  reason: 'no-ledger' | 'edit' | 'manage'
}

const COPY = {
  'no-ledger': {
    title: '이 가계부는 열 수 없어요',
    description:
      '초대를 받은 가계부만 열 수 있어요. 가계부 주인에게 초대를 요청하거나 다른 가계부를 열어 보세요.',
  },
  edit: {
    title: '이 화면은 편집 권한이 필요해요',
    description:
      '지금은 보기 전용으로 참여하고 있어요. 기록을 추가하거나 고치려면 가계부 주인에게 편집 권한을 요청해 보세요.',
  },
  manage: {
    title: '가계부 설정은 주인만 바꿀 수 있어요',
    description:
      '가계부 이름 같은 설정은 가계부 주인만 고칠 수 있어요. 바꾸고 싶다면 가계부 주인에게 요청해 보세요.',
  },
} as const

/** 권한 없음. 입력 UI는 렌더하지 않고 다음 행동만 준다. 문구는 docs/design/pages/common-screens.md 확정 문구 */
export function NoAccessPageMobile({ reason }: NoAccessPageMobileProps) {
  const navigate = useNavigate()
  const { currentLedgerId } = useCurrentLedger()
  const goBack = useGoBack(currentLedgerId)
  const home = currentLedgerId ? ROUTES.dashboard({ ledgerId: currentLedgerId }) : ROUTES.ledgers()
  const goHome = () => navigate(home, { replace: true })
  // 돌아갈 앱 안 기록이 있을 때만 [돌아가기]를 둔다. 주소창으로 바로 들어왔으면 [홈으로]만
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
  const { title, description } = COPY[reason]

  return (
    <ErrorPage
      icon={<Lock className="h-9 w-9" aria-hidden="true" />}
      title={title}
      description={description}
      actions={
        reason === 'no-ledger' ? (
          <>
            <Button block onClick={() => navigate(ROUTES.ledgers(), { replace: true })}>
              가계부 바꾸기
            </Button>
            <Button block variant="secondary" onClick={goHome}>
              홈으로
            </Button>
          </>
        ) : canGoBack ? (
          <>
            <Button block onClick={goBack}>
              돌아가기
            </Button>
            <Button block variant="secondary" onClick={goHome}>
              홈으로
            </Button>
          </>
        ) : (
          <Button block onClick={goHome}>
            홈으로
          </Button>
        )
      }
    />
  )
}
