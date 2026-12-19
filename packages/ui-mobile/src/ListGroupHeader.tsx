import type { ReactNode } from 'react'

interface ListGroupHeaderProps {
  children: ReactNode
  /** 오른쪽 보조 글자(예: 최대 10명) */
  aside?: ReactNode
}

/** 목록 그룹 머리글(P1). 왼쪽 제목, 오른쪽 보조 글자 */
export function ListGroupHeader({ children, aside }: ListGroupHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2 text-label font-bold text-muted-foreground">
      <h2 className="min-w-0 flex-1">{children}</h2>
      {aside ? <span className="flex-none font-medium">{aside}</span> : null}
    </div>
  )
}
