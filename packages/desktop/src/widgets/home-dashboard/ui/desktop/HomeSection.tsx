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

interface HomeCardProps {
  title: string
  /** 제목 오른쪽 바로가기(예: 통계 보기) */
  action?: { label: string; onClick: () => void }
  className?: string
  children: ReactNode
}

/** 홈 카드 틀: 제목 줄 40px 고정 + 본문 */
export function HomeCard({ title, action, className, children }: HomeCardProps) {
  return (
    <section
      aria-label={title}
      className={cn('flex flex-col rounded-xl border bg-card text-card-foreground', className)}
    >
      <div className="flex h-12 items-center justify-between px-5">
        <h2 className="text-title font-semibold">{title}</h2>
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            className="-mr-2 inline-flex h-8 items-center rounded-md px-2 text-label font-medium text-primary-ink hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {action.label}
          </button>
        ) : null}
      </div>
      {children}
    </section>
  )
}
