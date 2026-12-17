import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'

interface NoticeProps {
  title: string
  children?: ReactNode
  /** 닫기 버튼(44px). 없으면 닫을 수 없는 안내 */
  onDismiss?: () => void
  /** 오른쪽 아래 행동 버튼들 */
  actions?: ReactNode
  className?: string
}

/** 화면 안 인라인 안내 카드. 한 화면에 하나만 둔다. 입력 시트·로그인·문서 화면에는 두지 않는다 */
export function Notice({ title, children, onDismiss, actions, className }: NoticeProps) {
  return (
    <section className={cn('rounded-2xl border bg-card p-4', className)}>
      <div className="flex items-start gap-2">
        <h2 className="min-w-0 flex-1 text-body-m font-bold">{title}</h2>
        {onDismiss ? (
          <button
            type="button"
            aria-label="닫기"
            onClick={onDismiss}
            className="-my-2 -mr-2 flex h-touch-min w-touch-min flex-none items-center justify-center text-muted-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {children ? <div className="mt-1 text-body-d text-muted-foreground">{children}</div> : null}
      {actions ? <div className="mt-3 flex justify-end gap-2">{actions}</div> : null}
    </section>
  )
}
