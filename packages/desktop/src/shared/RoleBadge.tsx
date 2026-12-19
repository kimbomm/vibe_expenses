import type { MemberRole } from '@vibe/core/types'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'
import { cn } from '@vibe/core/lib/utils'

/** 권한은 색이 아니라 글자 배지(소유자 / 편집 가능 / 보기 전용)로 구분한다 */
export function RoleBadge({ role, className }: { role: MemberRole | null; className?: string }) {
  if (!role) return <span className="text-muted-foreground">-</span>
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center rounded-full px-2 text-caption font-medium whitespace-nowrap',
        role === 'owner' ? 'bg-primary/10 text-primary-ink' : 'bg-secondary text-muted-foreground',
        className
      )}
    >
      {ROLE_LABELS[role]}
    </span>
  )
}
