import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link2, UserPlus } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { josa } from '@vibe/core/lib/utils/josa'
import { MAX_LEDGER_MEMBERS } from '@vibe/core/entities/invitation/model/memberLimit'
import { useMembers, type MemberRow } from '@vibe/core/features/member-manage/model/useMembers'
import type { InvitableRole } from '@vibe/core/features/member-manage/lib/memberPolicy'
import type { Invitation } from '@vibe/core/types'
import { InviteMemberDialog } from '../../features/member-manage/ui/desktop/InviteMemberDialog'
import { MemberTable } from '../../widgets/member-table/ui/MemberTable.desktop'
import { isTyping } from '../../shared/isTyping'

/**
 * PC 멤버 화면(PC1 표 + PC2 초대 다이얼로그 + PC3 내보내기 확인).
 * 권한 변경·내보내기·초대·초대 취소는 owner만 보인다(viewer·editor는 목록만).
 * 대기 초대 조회는 owner만, 캐시가 없거나 10분이 지났을 때 1회(useMembers가 캐시를 쓴다)
 */
export function MembersPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const {
    ledger,
    notFound,
    members,
    pendingInvitations,
    usage,
    pendingLoading: pendingFetching,
    pendingKnown,
    pendingError,
    retryPending,
    isOwner,
    canInvite,
    checkEmail,
    changeRole,
    removeMember,
    invite,
    cancelInvitation,
  } = useMembers(ledgerId)

  const [inviteOpen, setInviteOpen] = useState(false)
  const [removing, setRemoving] = useState<MemberRow | null>(null)
  const removeName = removing?.name || removing?.email || '멤버'
  const [removeBusy, setRemoveBusy] = useState(false)
  const [savingUserId, setSavingUserId] = useState<string | null>(null)

  const showInvite = canInvite && !usage.isFull

  // N 멤버 초대. 입력 중이거나 다이얼로그가 열려 있으면 동작하지 않는다
  const openInvite = () => setInviteOpen(true)
  const openRef = useRef(openInvite)
  useEffect(() => {
    openRef.current = openInvite
  })
  useEffect(() => {
    if (!showInvite) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'n' && event.key !== 'N') return
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || document.querySelector('[aria-modal="true"]')) return
      // 전역 단축키(N = 거래 추가)보다 먼저 받아(캡처) 전역 동작을 막는다
      event.preventDefault()
      event.stopPropagation()
      openRef.current()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [showInvite])

  if (notFound || !ledger) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">멤버</h1>
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-12 text-center"
        >
          <p className="text-body-d font-medium">가계부를 불러오지 못했어요</p>
          <Button variant="outline" onClick={() => navigate(ROUTES.ledgers())}>
            가계부 관리로 가기
          </Button>
        </div>
      </div>
    )
  }

  const handleChangeRole = async (member: MemberRow, role: InvitableRole) => {
    setSavingUserId(member.userId)
    const result = await changeRole(member.userId, role)
    setSavingUserId(null)
    showToast(result.ok ? '권한을 바꿨어요' : result.message, {
      tone: result.ok ? 'default' : 'error',
    })
  }

  const handleRemove = async () => {
    if (!removing) return
    setRemoveBusy(true)
    const result = await removeMember(removing.userId)
    setRemoveBusy(false)
    if (result.ok) {
      showToast('멤버를 내보냈어요')
      setRemoving(null)
    } else {
      showToast(result.message, { tone: 'error' })
    }
  }

  const handleCancel = async (invitation: Invitation) => {
    const result = await cancelInvitation(invitation.id)
    showToast(result.ok ? '초대를 취소했어요' : result.message, {
      tone: result.ok ? 'default' : 'error',
    })
  }

  const memberCount = members.length
  const pendingCount = pendingInvitations.length
  // 조회에 실패했는데 빈 목록처럼 보이지 않게 오류와 [다시 시도]를 보인다
  const pendingFailed = isOwner && !!pendingError && pendingCount === 0
  const aloneAsOwner = memberCount <= 1 && pendingKnown && pendingCount === 0 && !pendingFetching

  return (
    <div className="space-y-4">
      <div className="flex flex-row flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">멤버</h1>
        <span className="text-label text-muted-foreground">
          멤버 {memberCount}명{isOwner && pendingKnown ? ` · 초대 대기 ${pendingCount}건` : ''} /
          최대 {MAX_LEDGER_MEMBERS}명
        </span>
        <span className="flex-1" />
        {showInvite ? (
          <Button onClick={openInvite}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            멤버 초대
            <Kbd className="border-white/40 bg-transparent text-primary-foreground">N</Kbd>
          </Button>
        ) : canInvite ? (
          <span role="status" className="text-label font-medium text-muted-foreground">
            인원이 가득 찼어요
          </span>
        ) : null}
      </div>

      <div className="relative rounded-xl border bg-card">
        <MemberTable
          members={members}
          pendingInvitations={pendingInvitations}
          pendingLoading={pendingFetching}
          canInvite={canInvite}
          savingUserId={savingUserId}
          onChangeRole={handleChangeRole}
          onRemove={setRemoving}
          onCancelInvitation={handleCancel}
        />
      </div>

      {pendingFailed ? (
        <div role="alert" className="rounded-xl border bg-card p-4">
          <p className="text-body-d font-medium text-expense">대기 중인 초대를 불러오지 못했어요</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void retryPending()}>
            다시 시도
          </Button>
        </div>
      ) : null}

      {aloneAsOwner ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-8 text-center">
          <p className="text-body-d text-muted-foreground">
            혼자 쓰는 가계부예요. 가족이나 친구를 초대하면 함께 기록할 수 있어요.
          </p>
          {showInvite ? (
            <Button onClick={openInvite}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              멤버 초대
            </Button>
          ) : null}
        </div>
      ) : null}

      {canInvite ? (
        <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
          <Link2 className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div id="link-invite-title" className="text-body-d font-bold">
              링크로 초대하기
            </div>
            <div id="link-invite-desc" className="text-label text-muted-foreground">
              준비 중이에요
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled
            aria-disabled="true"
            aria-describedby="link-invite-title link-invite-desc"
          >
            링크 만들기
          </Button>
        </div>
      ) : null}

      <InviteMemberDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        checkEmail={checkEmail}
        invite={invite}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`${removeName}${josa(removeName, '을/를')} 내보낼까요?`}
        description="내보내면 이 가계부를 볼 수 없어요"
        confirmLabel="내보내기"
        destructive
        loading={removeBusy}
        onConfirm={handleRemove}
      />
    </div>
  )
}
