import type { ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

interface BadgeProps {
  /** brand: 현재·소유자처럼 강조, neutral: 보통 상태. 구분은 색이 아니라 글자로 한다 */
  tone?: 'brand' | 'neutral'
  children: ReactNode
  className?: string
}

/** 작은 글자 배지(현재, 소유자, 편집 가능, 보기 전용). 글자가 의미를 전하고 색은 보조다 */
export function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex flex-none items-center rounded-full px-2 py-0.5 text-label font-bold whitespace-nowrap',
        tone === 'brand'
          ? 'bg-primary/15 text-primary-ink'
          : 'bg-secondary text-secondary-foreground',
        className
      )}
    >
      {children}
    </span>
  )
}
