import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'

interface ListRowProps {
  /** 왼쪽 아이콘·아바타 */
  leading: ReactNode
  title: ReactNode
  description?: ReactNode
  /** 제목 줄 오른쪽 배지 등(행 안, 누르는 영역에 포함) */
  badge?: ReactNode
  /** 오른쪽 끝 배지·글자(화살표 앞). 누르는 영역에 포함 */
  trailing?: ReactNode
  /** 있으면 행 전체가 눌린다. 없으면 글자만(소유자 행처럼 눌러도 변화 없음) */
  onClick?: () => void
  /** 눌리는 행이면 오른쪽에 화살표. 기본 true */
  chevron?: boolean
  /** 누르는 영역 밖 오른쪽 버튼(수정·취소). 행 전체 버튼과 겹치지 않게 따로 둔다 */
  action?: ReactNode
  /** 행 최소 높이 px (기본 72). 스켈레톤과 같게 둔다 */
  minHeight?: number
  'aria-label'?: string
}

/** 목록 행(P1). 아이콘, 제목 + 배지, 보조 글자, 화살표. 터치 대상 44px 이상 */
export function ListRow({
  leading,
  title,
  description,
  badge,
  trailing,
  onClick,
  chevron = true,
  action,
  minHeight = 72,
  'aria-label': ariaLabel,
}: ListRowProps) {
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2">
          <span className="min-w-0 truncate text-body-m font-bold">{title}</span>
          {badge}
        </span>
        {description ? (
          <span className="block truncate text-body-d text-muted-foreground">{description}</span>
        ) : null}
      </span>
      {trailing}
    </>
  )
  const bodyClass = 'flex min-w-0 flex-1 items-center gap-3 self-stretch px-4 py-2'

  return (
    <div className="flex items-center" style={{ minHeight }}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          className={cn(
            bodyClass,
            'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset active:bg-accent'
          )}
        >
          {body}
          {chevron ? (
            <ChevronRight className="h-5 w-5 flex-none text-muted-foreground" aria-hidden="true" />
          ) : null}
        </button>
      ) : (
        <div className={bodyClass}>{body}</div>
      )}
      {action ? <div className="flex flex-none items-center pr-2">{action}</div> : null}
    </div>
  )
}
