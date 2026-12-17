import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

interface ChoiceChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  /** 선택 표시(테두리·배경). 기본적으로 토글 버튼이라 `aria-pressed`로도 알린다 */
  selected?: boolean
  /** false면 `aria-pressed`를 붙이지 않는다(시트를 여는 버튼처럼 토글이 아닌 칩) */
  toggle?: boolean
  /** 앞에 붙는 색 점. CSS 변수 참조(예: getCategoryColor(name).cssVar). 색만으로 구분하지 않도록 글자가 항상 함께 있다 */
  dotColor?: string
  icon?: ReactNode
  /** 칸을 꽉 채우는 격자용(가운데 정렬) */
  block?: boolean
}

/** 선택 칩. 높이 44px(터치 대상), 선택은 `aria-pressed`와 테두리·배경으로 표시 */
export function ChoiceChip({
  selected = false,
  toggle = true,
  dotColor,
  icon,
  block,
  className,
  children,
  ...props
}: ChoiceChipProps) {
  return (
    <button
      type="button"
      aria-pressed={toggle ? selected : undefined}
      className={cn(
        'inline-flex h-11 min-w-11 flex-none items-center gap-1.5 rounded-full border px-3.5 text-body-d font-medium whitespace-nowrap transition-colors duration-(--motion-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:opacity-80 disabled:opacity-40',
        selected
          ? 'border-primary bg-primary/10 font-bold text-primary-ink'
          : 'border-input bg-background text-foreground',
        block && 'w-full justify-center',
        className
      )}
      {...props}
    >
      {dotColor ? (
        <i
          aria-hidden="true"
          className="h-2.5 w-2.5 flex-none rounded-full"
          style={{ backgroundColor: dotColor }}
        />
      ) : null}
      {icon}
      {children}
    </button>
  )
}
