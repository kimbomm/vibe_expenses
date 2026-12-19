import { cn } from '@vibe/core/lib/utils'

export interface ToggleProps {
  checked: boolean
  onCheckedChange?: (checked: boolean) => void
  'aria-label': string
  /** 부가 설명(예: "준비 중") 요소의 id */
  'aria-describedby'?: string
  /** 비활성이면 눌러도 바뀌지 않는다(준비 중·항상 켜짐) */
  disabled?: boolean
  className?: string
}

/** 켜짐/꺼짐 스위치. role=switch. 토큰 색만 쓴다 */
export function Toggle({
  checked,
  onCheckedChange,
  disabled = false,
  className,
  ...rest
}: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={rest['aria-label']}
      aria-describedby={rest['aria-describedby']}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed',
        // 비활성은 불투명도를 겹치지 않고 전용 색(옅은 채움 + 테두리)으로 윤곽을 남긴다
        disabled ? 'border-border bg-muted' : checked ? 'bg-primary' : 'bg-muted-foreground/40',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none h-5 w-5 rounded-full shadow-xs transition-transform',
          disabled ? 'bg-muted-foreground' : 'bg-background',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5'
        )}
      />
    </button>
  )
}
