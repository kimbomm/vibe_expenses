import type { ReactNode } from 'react'

interface ErrorPageProps {
  /** 가운데 아이콘(검색, 자물쇠 등). 크기는 이 컴포넌트가 정한다 */
  icon: ReactNode
  title: string
  description: string
  /** 버튼 1~2개 */
  actions: ReactNode
}

/** 안내 화면(P4): 404, 권한 없음. 사과 문구 없이 무엇이 문제인지와 다음 행동만 쓴다. 광고·안내 없음 */
export function ErrorPage({ icon, title, description, actions }: ErrorPageProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 grid h-20 w-20 place-items-center rounded-full bg-secondary text-muted-foreground">
        {icon}
      </div>
      <h1 className="text-title-lg font-bold">{title}</h1>
      <p className="mt-2 max-w-xs text-body-d text-muted-foreground">{description}</p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2">{actions}</div>
    </div>
  )
}
