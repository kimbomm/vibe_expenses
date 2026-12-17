import { AlertCircle } from 'lucide-react'
import { Button } from './Button'

interface ErrorStateProps {
  title?: string
  description?: string
  /** 있으면 [다시 시도] 버튼을 보인다 */
  onRetry?: () => void
}

/** 목록·카드 자리의 오류 표시. 모든 오류에는 다음 행동 버튼이 있다 */
export function ErrorState({
  title = '불러오지 못했어요',
  description = '잠시 뒤에 다시 시도해 주세요.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
      <AlertCircle className="mb-3 h-8 w-8 text-expense" aria-hidden="true" />
      <p className="text-title font-bold">{title}</p>
      <p className="mt-1 text-body-d text-muted-foreground">{description}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          다시 시도
        </Button>
      ) : null}
    </div>
  )
}
