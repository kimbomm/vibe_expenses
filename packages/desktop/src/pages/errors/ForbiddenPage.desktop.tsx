import { useNavigate } from 'react-router-dom'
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
 * 권한 없음. 404와 다른 화면이다.
 * - no-ledger: 멤버가 아닌 가계부 주소(내보내진 뒤 포함)
 * - insufficient: 멤버지만 이 화면을 열 권한이 없음(예: 보기 전용이 거래 입력 주소를 연 경우)
 * - check-failed: 권한을 확인하지 못함(네트워크 오류). 권한 없음과 구분한다
 */
export function ForbiddenPageDesktop(props: ForbiddenPageProps) {
  const navigate = useNavigate()
  const { current, homePath } = useCurrentLedger()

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
    return (
      <ErrorPage
        icon={Lock}
        title="이 화면을 열 권한이 없어요"
        description={
          props.required === 'manage'
            ? '가계부 주인만 열 수 있는 화면이에요.'
            : '보기 전용 멤버는 기록을 추가하거나 고칠 수 없어요. 편집 권한이 필요하면 가계부 주인에게 요청해 보세요.'
        }
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(ROUTES.ledgers())}>
              가계부 바꾸기
            </Button>
            <Button onClick={() => navigate(homePath, { replace: true })}>
              {current ? '대시보드로' : '가계부 목록으로'}
            </Button>
          </>
        }
      />
    )
  }

  return (
    <ErrorPage
      icon={Lock}
      title="이 가계부를 볼 권한이 없어요"
      description="초대를 받은 가계부만 열 수 있어요. 가계부 주인에게 초대를 요청하거나 다른 가계부로 바꿔 보세요."
      actions={
        <>
          <Button onClick={() => navigate(ROUTES.ledgers())}>가계부 바꾸기</Button>
          {current ? (
            <Button variant="outline" onClick={() => navigate(homePath, { replace: true })}>
              홈으로
            </Button>
          ) : null}
        </>
      }
    />
  )
}
