import { useState } from 'react'
import { LogOut, X } from 'lucide-react'
import { Avatar } from '@vibe/ui-mobile/Avatar'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { RadioCardGroup } from '@vibe/ui-mobile/RadioCardGroup'
import { showToast } from '@vibe/ui-mobile/showToast'
import type { ActionResult } from '@vibe/core/lib/actionResult'
import type { MemberRow } from '@vibe/core/features/member-manage/model/useMembers'
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type InvitableRole,
} from '@vibe/core/features/member-manage/lib/memberPolicy'

const ROLE_OPTIONS: Array<{ value: InvitableRole; label: string; description: string }> = (
  ['editor', 'viewer'] as const
).map((role) => ({ value: role, label: ROLE_LABELS[role], description: ROLE_DESCRIPTIONS[role] }))

interface RoleSheetProps {
  member: MemberRow
  onClose: () => void
  onChangeRole: (userId: string, role: InvitableRole) => Promise<ActionResult>
  onRemove: (userId: string) => Promise<ActionResult>
}

/**
 * 권한 변경 시트(P2). 라디오 카드 2개 + [저장] + [멤버 내보내기].
 * 내보내기는 바로 실행하지 않고 확인 시트를 거친다. 실패하면 시트를 유지하고 토스트로 알린다.
 */
export function RoleSheet({ member, onClose, onChangeRole, onRemove }: RoleSheetProps) {
  const current: InvitableRole = member.role === 'viewer' ? 'viewer' : 'editor'
  const [role, setRole] = useState<InvitableRole>(current)
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const name = member.name || member.email

  const save = async () => {
    if (role === current) {
      onClose()
      return
    }
    setSaving(true)
    try {
      const result = await onChangeRole(member.userId, role)
      if (result.ok) {
        showToast('권한을 바꿨어요')
        onClose()
      } else {
        showToast(result.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setRemoving(true)
    try {
      const result = await onRemove(member.userId)
      if (result.ok) {
        showToast(`${name}님을 내보냈어요`)
        setConfirming(false)
        onClose()
      } else {
        setConfirming(false)
        showToast(result.message)
      }
    } finally {
      setRemoving(false)
    }
  }

  return (
    <>
      <BottomSheet
        open
        onClose={onClose}
        ariaLabel={`${name}의 권한`}
        kind="input"
        dismissible={!saving && !removing}
        footer={
          <div className="grid gap-2">
            <Button block loading={saving} onClick={save}>
              저장
            </Button>
            <Button
              block
              variant="outline"
              className="text-expense"
              disabled={saving}
              onClick={() => setConfirming(true)}
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              멤버 내보내기
            </Button>
          </div>
        }
      >
        <div className="mb-4 flex items-center gap-3">
          <Avatar name={name} className="h-10 w-10 text-body-m" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-title font-bold">{name}</h2>
            <p className="truncate text-body-d text-muted-foreground">{member.email}</p>
          </div>
          <IconButton
            label="닫기"
            disabled={saving || removing}
            onClick={onClose}
            className="-mr-2"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        </div>
        <RadioCardGroup
          label="권한"
          options={ROLE_OPTIONS}
          value={role}
          onChange={setRole}
          disabled={saving}
        />
      </BottomSheet>
      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={remove}
        title={`${name}님을 내보낼까요?`}
        description="내보내면 이 가계부를 볼 수 없어요."
        confirmLabel="내보내기"
        destructive
        loading={removing}
      />
    </>
  )
}
