import type { ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

interface ListScreenProps {
  /** 목록 위 한 줄 띠(보기 전용 등) */
  banner?: ReactNode
  children: ReactNode
  /** 하단 고정 주 버튼 1개(가계부 만들기 등). safe-area를 지키고 스크롤 영역이 그만큼 비워진다 */
  footer?: ReactNode
}

/**
 * 목록 화면(P1)의 틀. 앱 바 아래에 놓는다.
 * 추가 동작은 하단 고정 주 버튼 또는 앱 바 오른쪽 아이콘 중 하나만 쓴다.
 */
export function ListScreen({ banner, children, footer }: ListScreenProps) {
  return (
    <div className="flex flex-1 flex-col">
      {banner}
      <div className={cn('flex-1', footer && 'pb-26')}>{children}</div>
      {footer ? (
        <div className="fixed inset-x-0 bottom-0 z-tabbar border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {footer}
        </div>
      ) : null}
    </div>
  )
}
