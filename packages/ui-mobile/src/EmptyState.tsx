import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description?: string
  /** 버튼 1개. editor 이상에게만 보여 준다 */
  action?: ReactNode
}

/** 빈 목록 안내: 아이콘 + 제목 + 설명 + 버튼 1개 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-secondary text-muted-foreground">
        {icon}
      </div>
      <p className="text-title font-bold">{title}</p>
      {description ? <p className="mt-1 text-body-d text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}
