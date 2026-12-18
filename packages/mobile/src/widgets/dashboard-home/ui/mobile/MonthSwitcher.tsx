import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from '@vibe/ui-mobile/IconButton'

interface MonthSwitcherProps {
  year: number
  /** 1~12 */
  month: number
  onPrev: () => void
  onNext: () => void
  /** 다음 달이 없을 때(이번 달) */
  nextDisabled?: boolean
}

/** 요약 카드 위의 이전/다음 달 이동 */
export function MonthSwitcher({ year, month, onPrev, onNext, nextDisabled }: MonthSwitcherProps) {
  return (
    <div className="flex h-11 items-center justify-between">
      <IconButton label="이전 달" onClick={onPrev}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </IconButton>
      <b className="text-body-m tabular-nums" aria-live="polite">
        {year}년 {month}월
      </b>
      <IconButton label="다음 달" onClick={onNext} disabled={nextDisabled}>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </IconButton>
    </div>
  )
}
