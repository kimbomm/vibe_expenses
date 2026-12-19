import { cn } from '@vibe/core/lib/utils'

interface ProgressBarProps {
  value: number
  max: number
  /** 스크린 리더용 이름. 예: "거래 추가 진행" */
  label: string
  className?: string
}

/** 진행 막대. 값은 숫자로도 읽힌다(aria-valuenow). 줄어드는 모션은 쓰지 않는다 */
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
        className="h-full rounded-full bg-primary transition-[width] duration-(--motion-base) ease-out motion-reduce:transition-none"
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  )
}
