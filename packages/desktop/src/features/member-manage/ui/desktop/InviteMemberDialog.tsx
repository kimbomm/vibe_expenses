import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@vibe/ui-desktop/button'
import { Input } from '@vibe/ui-desktop/input'
import { Label } from '@vibe/ui-desktop/label'
import { Modal } from '@vibe/ui-desktop/modal'
import { SegmentedControl } from '@vibe/ui-desktop/segmented-control'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { showToast } from '@vibe/ui-desktop/toast'
import {
  DEFAULT_INVITE_ROLE,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type InvitableRole,
} from '@vibe/core/features/member-manage/lib/memberPolicy'
import type { UseMembersResult } from '@vibe/core/features/member-manage/model/useMembers'
import { FieldError } from '../../../../shared/FieldError'
import { MODIFIER_KEY_LABEL } from '../../../../shared/modifierKey'

const ROLE_OPTIONS: { value: InvitableRole; label: string }[] = [
  { value: 'editor', label: ROLE_LABELS.editor },
  { value: 'viewer', label: ROLE_LABELS.viewer },
]

interface InviteMemberDialogProps {
  open: boolean
  onClose: () => void
  checkEmail: UseMembersResult['checkEmail']
  invite: UseMembersResult['invite']
}

/** PC2 이메일 초대 다이얼로그. 이메일 + 권한 세그먼트(기본 편집 가능). 검사를 통과해야 저장할 수 있다 */
export function InviteMemberDialog({ open, ...rest }: InviteMemberDialogProps) {
  // 열 때마다 새로 시작하도록 열려 있을 때만 마운트한다
  return open ? <Body {...rest} /> : null
}

function Body({ onClose, checkEmail, invite }: Omit<InviteMemberDialogProps, 'open'>) {
  const emailId = useId()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InvitableRole>(DEFAULT_INVITE_ROLE)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const check = checkEmail(email)
  const message = serverError ?? check.message

  const submit = async () => {
    if (saving || !check.canSubmit) return
    setSaving(true)
    setServerError(null)
    const result = await invite(email, role)
    setSaving(false)
    if (result.ok) {
      showToast('초대를 보냈어요')
      onClose()
    } else {
      setServerError(result.message)
      showToast(result.message, { tone: 'error' })
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.key === 'Enter' &&
      (event.metaKey || event.ctrlKey) &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <Modal
      open
      onOpenChange={(next) => !next && onClose()}
      title="멤버 초대"
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button type="submit" form="invite-member-form" disabled={saving || !check.canSubmit}>
            {saving ? '보내는 중...' : '초대 보내기'}
            {saving || !check.canSubmit ? null : (
              <Kbd className="border-white/40 bg-transparent text-primary-foreground">
                {MODIFIER_KEY_LABEL}↵
              </Kbd>
            )}
          </Button>
        </>
      }
    >
      <form
        id="invite-member-form"
        onSubmit={onSubmit}
        onKeyDown={onKeyDown}
        noValidate
        className="space-y-4"
      >
        <div>
          <Label htmlFor={emailId} className="mb-1.5 block">
            이메일
          </Label>
          <Input
            id={emailId}
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            placeholder="name@example.com"
            disabled={saving}
            aria-required="true"
            aria-invalid={!!message}
            aria-describedby={message ? `${emailId}-error` : undefined}
            data-autofocus=""
            onChange={(e) => {
              setEmail(e.target.value)
              setServerError(null)
            }}
          />
          <FieldError id={`${emailId}-error`} message={message} />
        </div>
        <div>
          <div className="mb-1.5 text-sm leading-none font-medium">권한</div>
          <SegmentedControl
            aria-label="초대할 권한"
            value={role}
            onChange={setRole}
            options={ROLE_OPTIONS}
            disabled={saving}
          />
          <p className="mt-2 text-label text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
        </div>
      </form>
    </Modal>
  )
}
