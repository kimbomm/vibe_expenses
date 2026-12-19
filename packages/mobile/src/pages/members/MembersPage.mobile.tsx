import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Link2, Plus, Users } from 'lucide-react'
import { AppBar } from '@vibe/ui-mobile/AppBar'
import { Button } from '@vibe/ui-mobile/Button'
import { ComingSoonCard } from '@vibe/ui-mobile/ComingSoonCard'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { ListGroupHeader } from '@vibe/ui-mobile/ListGroupHeader'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { Notice } from '@vibe/ui-mobile/Notice'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import { useMembers } from '@vibe/core/features/member-manage/model/useMembers'
import { InviteSheet } from '../../features/member-manage/ui/mobile/InviteSheet'
import {
  MEMBER_ROW_HEIGHT,
  MemberListRow,
} from '../../features/member-manage/ui/mobile/MemberListRow'
import { PendingInvitationRow } from '../../features/member-manage/ui/mobile/PendingInvitationRow'
import { RoleSheet } from '../../features/member-manage/ui/mobile/RoleSheet'
import { useGoBack } from '../../widgets/layout/main-layout/model/useGoBack'

/**
 * 모바일 멤버(쌓이는 목록 화면, 자기 앱 바). 소유자만 앱 바 + 로 초대하고, 행을 눌러 권한 변경·내보내기를
 * 한다. 편집 가능·보기 전용 멤버는 목록만 본다. 링크 초대는 준비 중인 비활성 카드다.
 * 읽기: 가계부는 store 캐시, 대기 초대는 소유자가 열 때 캐시가 없거나 10분이 지났으면 1회(그 안 재진입 0).
 * 대기 초대를 모르는 동안(조회 중·실패)에는 건수와 "혼자 쓰는 가계부" 안내를 숨긴다. 권한 변경·내보내기 뒤에는
 * 가계부 목록 재조회 1회(기존 동작).
 */
export function MembersPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  return ledgerId ? <MembersScreen key={ledgerId} ledgerId={ledgerId} /> : null
}

function MembersScreen({ ledgerId }: { ledgerId: string }) {
  const navigate = useNavigate()
  const goBack = useGoBack(ledgerId)
  const {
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
  const [roleTargetId, setRoleTargetId] = useState<string | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  const roleTarget = members.find((m) => m.userId === roleTargetId)
  const pendingCount = pendingInvitations.length
  const canOpenInvite = canInvite && !usage.isFull
  // 소유자만 대기 초대를 읽을 수 있다. 처음 읽는 동안 자리를 비워 두지 않고 스켈레톤을 보인다
  const pendingLoading = pendingFetching && pendingCount === 0
  // 조회에 실패했는데 빈 목록처럼 보이지 않게 오류와 [다시 시도]를 보인다
  const pendingFailed = isOwner && !!pendingError && pendingCount === 0

  const handleCancel = async (invitationId: string) => {
    setCancellingId(invitationId)
    try {
      const result = await cancelInvitation(invitationId)
      showToast(result.ok ? '초대를 취소했어요' : result.message)
    } finally {
      setCancellingId(null)
    }
  }

  return (
    // 셸 본문의 좌우·상하 여백을 상쇄해 앱 바가 화면 폭을 다 쓴다
    <div className="-mx-4 -my-6 flex flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
      <AppBar
        variant="stack"
        title="멤버"
        onBack={goBack}
        actions={
          canOpenInvite ? (
            <IconButton
              label="멤버 초대"
              aria-haspopup="dialog"
              onClick={() => setInviteOpen(true)}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          ) : undefined
        }
      />

      {notFound ? (
        <EmptyState
          icon={<Users className="h-8 w-8" aria-hidden="true" />}
          title="가계부를 찾을 수 없어요"
          description="내보내졌거나 주소가 바뀌었을 수 있어요."
          action={
            <Button onClick={() => navigate(ROUTES.ledgers(), { replace: true })}>
              가계부 목록
            </Button>
          }
        />
      ) : (
        <>
          <ListGroupHeader aside={`최대 ${usage.max}명`}>
            멤버 {members.length}명{isOwner && pendingKnown ? ` · 초대 대기 ${pendingCount}건` : ''}
          </ListGroupHeader>
          {canInvite && usage.isFull ? (
            <p role="status" className="px-4 pb-2 text-body-d text-muted-foreground">
              인원이 가득 찼어요. 대기 중인 초대를 취소하거나 멤버를 내보내면 초대할 수 있어요.
            </p>
          ) : null}
          <ul className="divide-y border-y">
            {members.map((member) => (
              <li key={member.userId}>
                <MemberListRow member={member} onSelect={setRoleTargetId} />
              </li>
            ))}
          </ul>

          {isOwner && pendingLoading ? (
            <div role="status" aria-label="대기 중인 초대를 불러오는 중" className="mt-3">
              <ListSkeleton rows={1} rowHeight={MEMBER_ROW_HEIGHT} />
            </div>
          ) : null}
          {pendingFailed ? (
            <ErrorState
              title="대기 중인 초대를 불러오지 못했어요"
              onRetry={() => void retryPending()}
            />
          ) : null}
          {pendingCount > 0 ? (
            <>
              <ListGroupHeader>대기 중인 초대 {pendingCount}건</ListGroupHeader>
              <ul className="divide-y border-y">
                {pendingInvitations.map((invitation) => (
                  <li key={invitation.id}>
                    <PendingInvitationRow
                      invitation={invitation}
                      canCancel={canInvite}
                      cancelling={cancellingId === invitation.id}
                      onCancel={handleCancel}
                    />
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          <div className="space-y-3 mt-4 px-4">
            {members.length === 1 && pendingKnown && pendingCount === 0 && !pendingLoading ? (
              <Notice
                title="혼자 쓰는 가계부예요"
                actions={
                  canOpenInvite ? (
                    <Button size="sm" onClick={() => setInviteOpen(true)}>
                      멤버 초대
                    </Button>
                  ) : undefined
                }
              >
                가족이나 친구를 초대하면 함께 기록할 수 있어요.
              </Notice>
            ) : null}
            {canInvite ? (
              <ComingSoonCard
                icon={<Link2 className="h-5 w-5" />}
                title="링크로 초대하기"
                description="준비 중이에요"
              />
            ) : null}
          </div>
        </>
      )}

      {roleTarget ? (
        <RoleSheet
          key={roleTarget.userId}
          member={roleTarget}
          onClose={() => setRoleTargetId(null)}
          onChangeRole={changeRole}
          onRemove={removeMember}
        />
      ) : null}
      {inviteOpen ? (
        <InviteSheet
          checkEmail={checkEmail}
          onInvite={invite}
          onClose={() => setInviteOpen(false)}
        />
      ) : null}
    </div>
  )
}
