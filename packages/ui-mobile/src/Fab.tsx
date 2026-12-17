import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

interface FabProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string
  children: ReactNode
}

/**
 * 탭 루트(홈·내역·자산)의 거래·자산 추가 버튼. 탭 바 위 16px 이상 띄운다(레이어 fab 40).
 * 이 버튼이 있는 화면은 스크롤 영역 하단 여백을 pb-fab-clearance(72px) 이상 둔다.
 */
export function Fab({ label, className, children, ...props }: FabProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'fixed right-4 bottom-[calc(var(--spacing-tabbar)+16px)] z-fab flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-fab transition-transform duration-(--motion-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden active:scale-95',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
