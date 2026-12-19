import { cn } from '@vibe/core/lib/utils'

export interface ToggleProps {
  checked: boolean
  onCheckedChange?: (checked: boolean) => void
  'aria-label': string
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
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-muted-foreground/40',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none h-5 w-5 rounded-full bg-background shadow-xs transition-transform',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5'
        )}
      />
    </button>
  )
}
