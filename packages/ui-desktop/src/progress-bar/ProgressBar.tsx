import { cn } from '@vibe/core/lib/utils'

export interface ProgressBarProps {
  value: number
  max: number
  /** 스크린리더용 이름. 예: "거래 추가 진행" */
  label: string
  className?: string
}

/** 진행 막대. 값이 바뀌어도 색만 쓰지 않고 글자(호출한 쪽의 "n/m건")를 함께 보여 준다 */
export function ProgressBar({ value, max, label, className }: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-secondary', className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-200"
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  )
}
