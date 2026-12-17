import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@vibe/core/lib/utils'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 아이콘만 있는 버튼이라 스크린 리더용 이름이 필수다 */
  label: string
}

/** 44x44 원형 아이콘 버튼 (앱 바, 시트 닫기 등) */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, className, children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      className={cn(
        'relative inline-flex h-touch-min w-touch-min flex-none items-center justify-center rounded-full text-foreground transition-colors duration-(--motion-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:bg-accent disabled:opacity-40',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
})
