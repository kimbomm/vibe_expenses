import { useState } from 'react'
import { FormSheet } from '@vibe/ui-mobile/FormSheet'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { TextField } from '@vibe/ui-mobile/TextField'
import { showToast } from '@vibe/ui-mobile/showToast'
import type { ActionResult } from '@vibe/core/lib/actionResult'
import type { InviteEmailCheck } from '@vibe/core/features/member-manage/lib/inviteValidation'
import {
  DEFAULT_INVITE_ROLE,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type InvitableRole,
} from '@vibe/core/features/member-manage/lib/memberPolicy'

const ROLE_OPTIONS = [
  { value: 'editor' as const, label: ROLE_LABELS.editor },
  { value: 'viewer' as const, label: ROLE_LABELS.viewer },
]

interface InviteSheetProps {
  /** 입력 검사(읽기 없음). 형식·이미 멤버·이미 초대·인원 가득 */
  checkEmail: (email: string) => InviteEmailCheck
  onInvite: (email: string, role: InvitableRole) => Promise<ActionResult>
  onClose: () => void
}

/** 이메일 초대 시트(P2). 이메일 + 권한 세그먼트(기본 편집 가능). 검사를 통과해야 저장이 켜진다 */
export function InviteSheet({ checkEmail, onInvite, onClose }: InviteSheetProps) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InvitableRole>(DEFAULT_INVITE_ROLE)
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)

  const check = checkEmail(email)
  // 입력 도중 "형식 오류"가 깜박이지 않게, 형식 문구는 칸을 벗어난 뒤에 보인다
  const message = check.status === 'invalid' && !touched ? undefined : (check.message ?? undefined)

  const send = async () => {
    if (!check.canSubmit) return
    setSending(true)
    try {
      const result = await onInvite(email, role)
      if (result.ok) {
        showToast('초대를 보냈어요')
        onClose()
      } else {
        showToast(result.message)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <FormSheet
      open
      onClose={onClose}
      onSubmit={send}
      title="멤버 초대"
      submitLabel="초대 보내기"
      submitting={sending}
      submitDisabled={!check.canSubmit}
      dirty={email.trim() !== ''}
    >
      <TextField
        label="이메일"
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        autoFocus
        enterKeyHint="send"
        placeholder="name@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        onBlur={() => setTouched(true)}
        error={message}
      />
      <div>
        <span className="mb-1.5 block text-label font-medium text-muted-foreground">권한</span>
        <SegmentedControl label="권한" options={ROLE_OPTIONS} value={role} onChange={setRole} />
        <p className="mt-1.5 text-label text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
      </div>
      <p className="text-label text-muted-foreground">
        받는 사람이 같은 이메일의 Google 계정으로 로그인하면 수락할 수 있어요.
      </p>
    </FormSheet>
  )
}
