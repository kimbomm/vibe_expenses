import { useNavigate } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ErrorPage } from '@vibe/ui-mobile/ErrorPage'
import { ROUTES } from '@vibe/core/config/routes'
import { useCurrentLedger } from '../../widgets/layout/main-layout/model/useCurrentLedger'

/** 라우터 `*`: 없는 주소. 탭 바 없이 앱 바 뒤로만 있다 */
export function NotFoundPageMobile() {
  const navigate = useNavigate()
  const { currentLedgerId } = useCurrentLedger()

  return (
    <ErrorPage
      icon={<SearchX className="h-9 w-9" aria-hidden="true" />}
      title="페이지를 찾을 수 없어요"
      description="주소가 바뀌었거나 삭제된 화면이에요. 홈에서 다시 찾아 보세요."
      actions={
        <Button
          block
          onClick={() =>
            navigate(
              currentLedgerId ? ROUTES.dashboard({ ledgerId: currentLedgerId }) : ROUTES.ledgers(),
              { replace: true }
            )
          }
        >
          홈으로
        </Button>
      }
    />
  )
}
