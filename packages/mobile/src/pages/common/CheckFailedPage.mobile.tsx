import { WifiOff } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ErrorPage } from '@vibe/ui-mobile/ErrorPage'

/** 권한 확인이 네트워크 오류로 실패한 경우. 권한 없음과 구분한다 */
export function CheckFailedPageMobile({ onRetry }: { onRetry: () => void }) {
  return (
    <ErrorPage
      icon={<WifiOff className="h-9 w-9" aria-hidden="true" />}
      title="확인하지 못했어요"
      description="가계부 정보를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요."
      actions={
        <Button block onClick={onRetry}>
          다시 시도
        </Button>
      }
    />
  )
}
