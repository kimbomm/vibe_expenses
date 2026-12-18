import type { ReactNode } from 'react'
import { ArrowLeft, ChevronDown, X } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { IconButton } from './IconButton'

export interface AppBarProps {
  /**
   * root: 탭 루트(제목 = 가계부 이름, 누르면 전환), stack: 쌓이는 화면(뒤로 화살표),
   * modal: 전체 화면 모달(닫기 X)
   */
  variant?: 'root' | 'stack' | 'modal'
  title?: ReactNode
  /** stack: 뒤로 화살표, modal: 닫기 */
  onBack?: () => void
  /** root에서 제목을 누르면 호출(가계부 전환). 없으면 제목은 글자만 */
  onTitleClick?: () => void
  /** 오른쪽 아이콘 영역 (IconButton 등) */
  actions?: ReactNode
  className?: string
}

/** 높이 52px + 상단 safe-area. 스크롤해도 위에 붙어 있다 */
export function AppBar({
  variant = 'stack',
  title,
  onBack,
  onTitleClick,
  actions,
  className,
}: AppBarProps) {
  const titleText = <span className="min-w-0 truncate text-title font-bold">{title}</span>

  return (
    <header
      className={cn(
        'sticky top-0 z-tabbar flex h-appbar flex-none items-center gap-1 border-b bg-background pt-[env(safe-area-inset-top)] pr-2 pl-2',
        className
      )}
    >
      {variant === 'stack' ? (
        <IconButton label="뒤로" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      ) : null}
      {variant === 'modal' ? (
        <IconButton label="닫기" onClick={onBack}>
          <X className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      ) : null}

      <div className={cn('flex min-w-0 flex-1 items-center', variant === 'root' && 'pl-2')}>
        {variant === 'root' && onTitleClick ? (
          <button
            type="button"
            onClick={onTitleClick}
            aria-haspopup="dialog"
            className="-ml-2 inline-flex min-h-touch-min max-w-full items-center gap-1 rounded-xl px-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:bg-accent"
          >
            {titleText}
            <ChevronDown className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
          </button>
        ) : (
          // 제목 글자만. 페이지 제목(h1)은 본문 화면이 가진다
          <div className="min-w-0 flex-1 truncate text-title font-bold">{title}</div>
        )}
      </div>

      {actions ? <div className="flex flex-none items-center">{actions}</div> : null}
    </header>
  )
}
