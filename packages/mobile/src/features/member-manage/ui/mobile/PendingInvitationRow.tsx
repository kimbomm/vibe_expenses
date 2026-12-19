import { format } from 'date-fns'
import { Mail } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ListRow } from '@vibe/ui-mobile/ListRow'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'
import type { Invitation } from '@vibe/core/types'

/** 대기 중인 초대 행. [취소]는 확인 없이 바로(다시 초대하면 되므로). 취소는 소유자만 보인다 */
export function PendingInvitationRow({
  invitation,
  canCancel,
  cancelling,
  onCancel,
}: {
  invitation: Invitation
  canCancel: boolean
  cancelling: boolean
  onCancel: (invitationId: string) => void
}) {
  return (
    <ListRow
      minHeight={68}
      leading={
        <span
          aria-hidden="true"
          className="grid h-10 w-10 flex-none place-items-center rounded-full bg-muted text-muted-foreground"
        >
          <Mail className="h-5 w-5" />
        </span>
      }
      title={invitation.email}
      description={`${ROLE_LABELS[invitation.role]} · ${format(invitation.createdAt, 'M월 d일')}에 보냄`}
      action={
        canCancel ? (
          <Button
            variant="ghost"
            size="sm"
            loading={cancelling}
            aria-label={`${invitation.email} 초대 취소`}
            onClick={() => onCancel(invitation.id)}
          >
            취소
          </Button>
        ) : null
      }
    />
  )
}
