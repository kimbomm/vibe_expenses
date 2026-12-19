import { Badge } from '@vibe/ui-mobile/Badge'
import { Avatar } from '@vibe/ui-mobile/Avatar'
import { ListRow } from '@vibe/ui-mobile/ListRow'
import type { MemberRow } from '@vibe/core/features/member-manage/model/useMembers'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'

export const MEMBER_ROW_HEIGHT = 68

/** 멤버 행. 권한을 바꿀 수 있는 사람(canModify)에게만 눌리고 화살표가 보인다(소유자 행은 아니다) */
export function MemberListRow({
  member,
  onSelect,
}: {
  member: MemberRow
  onSelect: (userId: string) => void
}) {
  return (
    <ListRow
      minHeight={MEMBER_ROW_HEIGHT}
      leading={<Avatar name={member.name || member.email} className="h-10 w-10 text-body-m" />}
      title={member.isMe ? `${member.name || member.email} (나)` : member.name || member.email}
      description={member.email}
      trailing={
        <Badge tone={member.role === 'owner' ? 'brand' : 'neutral'}>
          {ROLE_LABELS[member.role]}
        </Badge>
      }
      onClick={member.canModify ? () => onSelect(member.userId) : undefined}
      aria-label={
        member.canModify
          ? `${member.name || member.email}, ${ROLE_LABELS[member.role]}, 권한 변경`
          : undefined
      }
    />
  )
}
