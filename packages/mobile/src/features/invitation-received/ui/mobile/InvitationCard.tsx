import { BookOpen } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'
import type { Invitation } from '@vibe/core/types'

interface InvitationCardProps {
  invitation: Invitation
  /** 이 카드가 처리 중인 동작. 처리 중에는 두 버튼 모두 눌리지 않는다 */
  busy: 'accept' | 'reject' | null
  /** 다른 카드가 처리 중이라 잠깐 눌리지 않게 한다 */
  disabled: boolean
  onAccept: (invitation: Invitation) => void
  onReject: (invitation: Invitation) => void
}

/** 받은 초대 카드: 가계부 이름·초대한 사람·권한 + [거절][수락]. 거절은 확인 없이 바로 */
export function InvitationCard({
  invitation,
  busy,
  disabled,
  onAccept,
  onReject,
}: InvitationCardProps) {
  const inactive = disabled || busy !== null
  return (
    <li className="rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 flex-none place-items-center rounded-[10px] bg-primary/15 text-primary-ink"
        >
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-body-m font-bold">{invitation.ledgerName}</h3>
          <p className="truncate text-body-d text-muted-foreground">
            {invitation.invitedByName}님이 초대했어요 · {ROLE_LABELS[invitation.role]}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          loading={busy === 'reject'}
          disabled={inactive}
          aria-label={`${invitation.ledgerName} 초대 거절`}
          onClick={() => onReject(invitation)}
        >
          거절
        </Button>
        <Button
          loading={busy === 'accept'}
          disabled={inactive}
          aria-label={`${invitation.ledgerName} 초대 수락`}
          onClick={() => onAccept(invitation)}
        >
          수락
        </Button>
      </div>
    </li>
  )
}
