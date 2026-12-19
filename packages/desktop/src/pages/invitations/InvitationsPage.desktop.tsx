import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'
import { useReceivedInvitations } from '@vibe/core/features/invitation-received/model/useReceivedInvitations'
import { formatDateString } from '@vibe/core/lib/utils/format'
import type { Invitation } from '@vibe/core/types'

const STATUS_LABELS: Record<Invitation['status'], string> = {
  pending: '대기 중',
  accepted: '수락함',
  rejected: '거절함',
}

/**
 * 받은 초대 화면(상단 바 편지 아이콘 → 이 페이지). 카드에 가계부 이름·초대한 사람·권한 + [거절][수락].
 * 수락은 기존 batch 흐름(useReceivedInvitations.accept). 성공하면 토스트 후 그 가계부 홈으로 간다
 */
export function InvitationsPageDesktop() {
  const navigate = useNavigate()
  const { pending, past, loading, error, retry, refresh, accept, reject } = useReceivedInvitations()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [acceptError, setAcceptError] = useState<string | null>(null)

  const handleAccept = async (invitation: Invitation) => {
    setBusyId(invitation.id)
    setAcceptError(null)
    const result = await accept(invitation)
    setBusyId(null)
    if (result.ok) {
      showToast(`${result.ledgerName}에 참여했어요`)
      navigate(ROUTES.dashboard({ ledgerId: result.ledgerId }))
    } else {
      setAcceptError(result.message)
    }
  }

  const handleReject = async (invitation: Invitation) => {
    setBusyId(invitation.id)
    const result = await reject(invitation.id)
    setBusyId(null)
    if (!result.ok) showToast(result.message, { tone: 'error' })
  }

  const handleRefresh = async () => {
    setAcceptError(null)
    await refresh()
  }

  return (
    <div className="mx-auto space-y-4 w-full max-w-[760px]">
      <h1 className="text-2xl font-bold">받은 초대</h1>

      {acceptError ? (
        <div role="alert" className="rounded-xl border bg-card p-4">
          <p className="text-body-d font-medium text-expense">{acceptError}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={handleRefresh}>
            목록 새로고침
          </Button>
        </div>
      ) : null}

      {error && pending.length === 0 && past.length === 0 ? (
        <div role="alert" className="rounded-xl border bg-card p-4">
          <p className="text-body-d font-medium text-expense">초대를 불러오지 못했어요</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void retry()}>
            다시 시도
          </Button>
        </div>
      ) : loading && pending.length === 0 && past.length === 0 ? (
        <div aria-busy="true" aria-label="받은 초대를 불러오는 중" className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-secondary" />
          ))}
        </div>
      ) : pending.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border bg-card px-4 py-12 text-center">
          <Mail className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="text-body-d font-medium">받은 초대가 없어요</p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="대기 중인 초대">
          {pending.map((invitation) => (
            <li
              key={invitation.id}
              className="flex items-center gap-4 rounded-xl border bg-card p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-bold" title={invitation.ledgerName}>
                  {invitation.ledgerName}
                </div>
                <div className="mt-0.5 truncate text-label text-muted-foreground">
                  {invitation.invitedByName}님이 초대했어요 · {ROLE_LABELS[invitation.role]}
                </div>
              </div>
              <Button
                variant="outline"
                disabled={busyId === invitation.id}
                onClick={() => handleReject(invitation)}
                aria-label={`${invitation.ledgerName} 초대 거절`}
              >
                거절
              </Button>
              <Button
                disabled={busyId === invitation.id}
                onClick={() => handleAccept(invitation)}
                aria-label={`${invitation.ledgerName} 초대 수락`}
              >
                {busyId === invitation.id ? '처리 중...' : '수락'}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {past.length > 0 ? (
        <section aria-labelledby="past-invitations" className="pt-2">
          <h2 id="past-invitations" className="mb-2 text-label font-medium text-muted-foreground">
            지난 초대
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {past.map((invitation) => (
              <li key={invitation.id} className="flex items-center gap-3 px-4 py-3 text-body-d">
                <span className="min-w-0 flex-1 truncate" title={invitation.ledgerName}>
                  {invitation.ledgerName}
                </span>
                <span className="shrink-0 text-label text-muted-foreground">
                  {STATUS_LABELS[invitation.status]} ·{' '}
                  {formatDateString(invitation.respondedAt ?? invitation.createdAt, 'yyyy.MM.dd')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
