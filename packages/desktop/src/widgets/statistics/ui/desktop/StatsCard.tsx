import type { ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

/** 로딩 자리표시. 실제 내용과 같은 높이를 쓰므로 데이터가 와도 레이아웃이 밀리지 않는다 */
export function SkeletonBar({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded bg-muted motion-safe:animate-pulse', className)}
    />
  )
}

interface StatsCardProps {
  title: string
  /** 제목 줄 오른쪽(범례, 탭 등) */
  aside?: ReactNode
  className?: string
  children: ReactNode
}

/** 통계 카드 틀: 제목 줄 48px 고정 + 본문 */
export function StatsCard({ title, aside, className, children }: StatsCardProps) {
  return (
    <section
      aria-label={title}
      className={cn('flex flex-col rounded-xl border bg-card text-card-foreground', className)}
    >
      <div className="flex h-12 items-center justify-between gap-3 px-5">
        <h2 className="text-title font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** 카드 안 오류·빈 상태 한 줄 */
export function CardMessage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-5 pb-5 text-body-d text-muted-foreground',
        className
      )}
    >
      {children}
    </div>
  )
}
