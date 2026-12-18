import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@vibe/core/lib/utils'

interface ChoiceChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  selected?: boolean
  /** 앞의 색 점. CSS 색 값(예: `var(--chart-3)`). 카테고리 색에 쓴다 */
  dotColor?: string
}

/** 고르거나 해제하는 알약 버튼(최근 카테고리 등). 선택 여부는 aria-pressed로도 알린다 */
export function ChoiceChip({
  selected = false,
  dotColor,
  className,
  children,
  ...props
}: ChoiceChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-label font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50',
        selected
          ? 'border-primary bg-primary/10 text-primary-ink'
          : 'border-input bg-background text-foreground hover:bg-accent',
        className
      )}
      {...props}
    >
      {dotColor ? (
        <span
          aria-hidden="true"
          className="h-2 w-2 flex-none rounded-full"
          style={{ backgroundColor: dotColor }}
        />
      ) : null}
      <span className="truncate">{children}</span>
    </button>
  )
}
