import { useLocation, useNavigate } from 'react-router-dom'
import { Lock, WifiOff } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ErrorPage } from '@vibe/ui-desktop/error-page'
import { ROUTES } from '@vibe/core/config/routes'
import type { RequiredPermission } from '@vibe/core/hooks/permissionGuard'
import { useCurrentLedger } from '../../widgets/layout/model/useCurrentLedger'

type ForbiddenPageProps =
  | { variant: 'no-ledger' }
  | { variant: 'insufficient'; required: RequiredPermission }
  | { variant: 'check-failed'; onRetry: () => void }

/**
 * 권한 없음. 404와 다른 화면이다. 문구는 common-screens.md의 "확정 문구".
 * - no-ledger: 멤버가 아닌 가계부 주소(내보내진 뒤 포함)
 * - insufficient: 멤버지만 이 화면을 열 권한이 없음(viewer의 입력·수정 주소, editor의 가계부 수정)
 * - check-failed: 권한을 확인하지 못함(네트워크 오류). 권한 없음과 구분한다
 */
export function ForbiddenPageDesktop(props: ForbiddenPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { homePath } = useCurrentLedger()
  // 주소창으로 바로 들어왔으면 돌아갈 앱 안 화면이 없다
  const canGoBack = location.key !== 'default'
  const home = <Button onClick={() => navigate(homePath, { replace: true })}>홈으로</Button>

  if (props.variant === 'check-failed') {
    return (
      <ErrorPage
        icon={WifiOff}
        title="확인하지 못했어요"
        description="가계부 정보를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요."
        actions={<Button onClick={props.onRetry}>다시 시도</Button>}
      />
    )
  }

  if (props.variant === 'insufficient') {
    const manage = props.required === 'manage'
    return (
      <ErrorPage
        icon={Lock}
        title={manage ? '가계부 설정은 주인만 바꿀 수 있어요' : '이 화면은 편집 권한이 필요해요'}
        description={
          manage
            ? '가계부 이름 같은 설정은 가계부 주인만 고칠 수 있어요. 바꾸고 싶다면 가계부 주인에게 요청해 보세요.'
            : '지금은 보기 전용으로 참여하고 있어요. 기록을 추가하거나 고치려면 가계부 주인에게 편집 권한을 요청해 보세요.'
        }
        actions={
          <>
            {canGoBack ? (
              <Button variant="outline" onClick={() => navigate(-1)}>
                돌아가기
              </Button>
            ) : null}
            {home}
          </>
        }
      />
    )
  }

  return (
    <ErrorPage
      icon={Lock}
      title="이 가계부는 열 수 없어요"
      description="초대를 받은 가계부만 열 수 있어요. 가계부 주인에게 초대를 요청하거나 다른 가계부를 열어 보세요."
      actions={
        <>
          <Button variant="outline" onClick={() => navigate(ROUTES.ledgers())}>
            가계부 바꾸기
          </Button>
          {home}
        </>
      }
    />
  )
}
