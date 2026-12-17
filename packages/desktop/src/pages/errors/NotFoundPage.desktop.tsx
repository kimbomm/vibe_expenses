import { useLocation, useNavigate } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ErrorPage } from '@vibe/ui-desktop/error-page'
import { useCurrentLedger } from '../../widgets/layout/model/useCurrentLedger'

/** 라우터 `*`에 연결되는 404. 사과 문구 없이 무엇이 문제인지와 다음 행동만 쓴다 */
export function NotFoundPageDesktop() {
  const navigate = useNavigate()
  const location = useLocation()
  const { current, homePath } = useCurrentLedger()
  // 주소를 직접 입력해 들어왔으면 돌아갈 앱 안 화면이 없다
  const canGoBack = location.key !== 'default'

  return (
    <ErrorPage
      icon={SearchX}
      title="페이지를 찾을 수 없어요"
      description={`주소가 바뀌었거나 삭제된 화면이에요. ${current ? '대시보드' : '가계부 목록'}에서 다시 찾아 보세요.`}
      actions={
        <>
          {canGoBack ? (
            <Button variant="outline" onClick={() => navigate(-1)}>
              이전 화면
            </Button>
          ) : null}
          <Button onClick={() => navigate(homePath, { replace: true })}>
            {current ? '대시보드로' : '가계부 목록으로'}
          </Button>
        </>
      }
    />
  )
}
