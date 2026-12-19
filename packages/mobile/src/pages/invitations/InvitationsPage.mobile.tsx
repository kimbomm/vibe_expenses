import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { AlertCircle, Check, Mail, X } from 'lucide-react'
import { Badge } from '@vibe/ui-mobile/Badge'
import { Button } from '@vibe/ui-mobile/Button'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { ListGroupHeader } from '@vibe/ui-mobile/ListGroupHeader'
import { ListRow } from '@vibe/ui-mobile/ListRow'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import { useReceivedInvitations } from '@vibe/core/features/invitation-received/model/useReceivedInvitations'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'
import type { Invitation } from '@vibe/core/types'
import { InvitationCard } from '../../features/invitation-received/ui/mobile/InvitationCard'

const LAST_LEDGER_KEY = 'lastLedgerId'

/**
 * 모바일 받은 초대(쌓이는 목록 화면). 카드마다 [거절][수락]. 수락하면 그 가계부 홈으로 간다.
 * 읽기: 들어올 때 받은 초대 1회(이메일 단위), 수락 뒤 가계부 목록 1회.
 */
export function InvitationsPageMobile() {
  const navigate = useNavigate()
  const { pending, past, loading, error, retry, refresh, accept, reject } = useReceivedInvitations()
  const [busy, setBusy] = useState<{ id: string; action: 'accept' | 'reject' } | null>(null)
  const [acceptError, setAcceptError] = useState<string | null>(null)
  // 첫 조회가 시작되기 전 한 프레임에 "초대가 없어요"가 번쩍이지 않도록 조회가 시작됐는지 본다
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (loading) setStarted(true)
  }, [loading])

  const handleAccept = async (invitation: Invitation) => {
    setBusy({ id: invitation.id, action: 'accept' })
    setAcceptError(null)
    try {
      const result = await accept(invitation)
      if (result.ok) {
        showToast(`${result.ledgerName}에 참여했어요`)
        localStorage.setItem(LAST_LEDGER_KEY, result.ledgerId)
        navigate(ROUTES.dashboard({ ledgerId: result.ledgerId }), { replace: true })
      } else {
        setAcceptError(result.message)
      }
    } finally {
      setBusy(null)
    }
  }

  const handleReject = async (invitation: Invitation) => {
    setBusy({ id: invitation.id, action: 'reject' })
    setAcceptError(null)
    try {
      const result = await reject(invitation.id)
      showToast(result.ok ? '초대를 거절했어요' : result.message)
    } finally {
      setBusy(null)
    }
  }

  const handleRefresh = async () => {
    setAcceptError(null)
    await refresh()
  }

  const isEmpty = pending.length === 0 && past.length === 0
  const showFetchError = isEmpty && !!error
  const showSkeleton = isEmpty && !showFetchError && (loading || !started)

  return (
    <div className="-mx-4 -my-6 flex flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
      {showFetchError ? (
        <ErrorState title="초대를 불러오지 못했어요" onRetry={() => void retry()} />
      ) : showSkeleton ? (
        <div role="status" aria-label="불러오는 중">
          <ListSkeleton rows={3} rowHeight={72} />
        </div>
      ) : (
        <>
          {acceptError ? (
            <div role="alert" className="mx-4 mt-4 rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 flex-none text-expense" aria-hidden="true" />
                <p className="min-w-0 flex-1 text-body-m">{acceptError}</p>
              </div>
              <Button variant="outline" block className="mt-3" onClick={handleRefresh}>
                목록 새로고침
              </Button>
            </div>
          ) : null}

          {pending.length > 0 ? (
            <>
              <ListGroupHeader>대기 중 {pending.length}건</ListGroupHeader>
              <ul className="flex flex-col gap-3 px-4">
                {pending.map((invitation) => (
                  <InvitationCard
                    key={invitation.id}
                    invitation={invitation}
                    busy={busy?.id === invitation.id ? busy.action : null}
                    disabled={busy !== null}
                    onAccept={handleAccept}
                    onReject={handleReject}
                  />
                ))}
              </ul>
            </>
          ) : isEmpty ? (
            <EmptyState
              icon={<Mail className="h-8 w-8" aria-hidden="true" />}
              title="받은 초대가 없어요"
              description="누군가 초대하면 여기에 나타나요."
            />
          ) : (
            <p className="px-4 pt-6 text-center text-body-d text-muted-foreground">
              대기 중인 초대가 없어요
            </p>
          )}

          {past.length > 0 ? (
            <>
              <ListGroupHeader>지난 초대</ListGroupHeader>
              <ul className="divide-y border-y">
                {past.map((invitation) => {
                  const accepted = invitation.status === 'accepted'
                  return (
                    <li key={invitation.id}>
                      <ListRow
                        minHeight={64}
                        leading={
                          <span
                            aria-hidden="true"
                            className="grid h-10 w-10 flex-none place-items-center rounded-full bg-secondary text-muted-foreground"
                          >
                            {accepted ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
                          </span>
                        }
                        title={invitation.ledgerName}
                        description={`${accepted ? '수락함' : '거절함'}${
                          invitation.respondedAt
                            ? ` · ${format(invitation.respondedAt, 'M월 d일')}`
                            : ''
                        }`}
                        trailing={<Badge>{ROLE_LABELS[invitation.role]}</Badge>}
                      />
                    </li>
                  )
                })}
              </ul>
            </>
          ) : null}
        </>
      )}
    </div>
  )
}
