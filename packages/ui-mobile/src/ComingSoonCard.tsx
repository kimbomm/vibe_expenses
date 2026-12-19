import type { ReactNode } from 'react'

interface ComingSoonCardProps {
  icon: ReactNode
  title: string
  description?: string
}

/** 아직 동작하지 않는 기능 자리표시. 눌리지 않고 스크린 리더는 "준비 중, 비활성"으로 읽는다 */
export function ComingSoonCard({ icon, title, description }: ComingSoonCardProps) {
  return (
    <div
      role="group"
      aria-disabled="true"
      aria-label={`${title}, 준비 중`}
      className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card p-4 opacity-70"
    >
      <span aria-hidden="true" className="flex-none text-muted-foreground">
        {icon}
      </span>
      <span aria-hidden="true" className="min-w-0 flex-1">
        <span className="block text-body-m font-bold">{title}</span>
        {description ? (
          <span className="block text-label text-muted-foreground">{description}</span>
        ) : null}
      </span>
      <span
        aria-hidden="true"
        className="flex-none rounded-full bg-secondary px-2 py-0.5 text-label font-bold text-secondary-foreground"
      >
        준비 중
      </span>
    </div>
  )
}
