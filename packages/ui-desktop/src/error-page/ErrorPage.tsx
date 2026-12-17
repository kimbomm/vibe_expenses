import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface ErrorPageProps {
  icon: LucideIcon
  title: string
  description: string
  /** 다음 행동 버튼(1~2개) */
  actions: ReactNode
}

/** 404·권한 없음 같은 안내 화면. 앱 안에서는 본문 영역 가운데에 놓는다 */
export function ErrorPage({ icon: Icon, title, description, actions }: ErrorPageProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-10">
      <div className="w-full max-w-[420px] text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-secondary">
          <Icon className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="text-title-lg font-bold">{title}</h1>
        <p className="mt-2 mb-5 text-body-d text-muted-foreground">{description}</p>
        <div className="flex flex-wrap justify-center gap-2">{actions}</div>
      </div>
    </div>
  )
}
