import { useCallback, useEffect, useMemo } from 'react'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { useAuthStore } from '../../../entities/user/model/store'
import {
  PENDING_INVITATION_CACHE_TTL_MS,
  useInvitationStore,
} from '../../../entities/invitation/model/store'
import { getInviteErrorMessage } from '../../../entities/invitation/model/memberLimit'
import type { MemberUsage } from '../../../entities/invitation/model/memberLimit'
import { failure, type ActionResult } from '../../../lib/actionResult'
import { shouldRetryFetch } from '../../../lib/fetchRetry'
import type { Invitation, Ledger, Member } from '../../../types'
import { checkInviteEmail, normalizeEmail, type InviteEmailCheck } from '../lib/inviteValidation'
import {
  canModifyMember,
  computeMemberUsage,
  getMemberPermissions,
  type InvitableRole,
  type MemberPermissions,
} from '../lib/memberPolicy'
import { shouldFetchPending } from '../lib/pendingCache'

export interface MemberRow extends Member {
  isMe: boolean
  /** 권한 변경·내보내기 컨트롤 노출(owner가 보는 owner 외 다른 멤버) */
  canModify: boolean
}

export interface UseMembersResult extends MemberPermissions {
  ledger: Ledger | undefined
  /** 가계부 목록이 아직 없거나 id가 목록에 없다 */
  notFound: boolean
  members: MemberRow[]
  /** owner만 값이 있다(viewer·editor는 규칙상 읽을 수 없어 빈 배열) */
  pendingInvitations: Invitation[]
  /** 멤버 + 대기 초대. 머리글 "멤버 N명 · 초대 대기 M건 / 최대 10명"에 쓴다 */
  usage: MemberUsage
  loading: boolean
  /** 이 가계부의 대기 초대를 조회 중이다(owner만. 권한 변경·내보내기 등 다른 로딩과 분리) */
  pendingLoading: boolean
  /** 대기 초대 수를 확정값으로 안다(owner가 조회에 성공했고 실패 상태가 아님). 아니면 건수를 숨긴다 */
  pendingKnown: boolean
  /** 대기 초대 조회 실패 문구(owner만 조회한다. 없으면 null). 초대 전송·취소 실패와는 별개 */
  pendingError: string | null
  /** 실패한 대기 초대 조회를 1회 다시 한다. 오류가 없거나 조회 중이면 아무것도 하지 않는다 */
  retryPending: () => Promise<void>
  /** 초대 입력 검사(칸 아래 문구·저장 버튼 활성). 순수 계산이라 입력마다 불러도 읽기가 없다 */
  checkEmail: (email: string) => InviteEmailCheck
  changeRole: (userId: string, role: InvitableRole) => Promise<ActionResult>
  /** 멤버 내보내기. 확인 시트는 화면이 띄운다 */
  removeMember: (userId: string) => Promise<ActionResult>
  /** 이메일 초대. 입력 검사에서 실패하면 보내지 않고 message를 돌려준다 */
  invite: (email: string, role: InvitableRole) => Promise<ActionResult>
  /** 대기 초대 취소(확인 없이 바로) */
  cancelInvitation: (invitationId: string) => Promise<ActionResult>
}

const EMPTY_INVITATIONS: Invitation[] = []

/**
 * 멤버 목록·권한 변경·내보내기·이메일 초대·대기 초대 취소(모바일 목록과 PC 표가 같이 쓴다).
 * 읽기: 가계부는 store 캐시를 쓴다. 대기 초대는 owner가 화면에 들어올 때 캐시가 없거나 10분이
 * 지났으면 1회 조회하고(10분 안 재진입 0회), 초대·취소 뒤 재조회는 store가 한다(캐시 즉시 갱신). 권한 변경·내보내기 뒤에는
 * 가계부 목록을 다시 읽는다(기존 동작, 1회).
 */
export function useMembers(ledgerId: string | undefined): UseMembersResult {
  const user = useAuthStore((s) => s.user)
  const ledger = useLedgerStore((s) => s.ledgers.find((l) => l.id === ledgerId))
  const fetchLedgers = useLedgerStore((s) => s.fetchLedgers)
  const loading = useInvitationStore((s) => s.loading)
  const pendingFetching = useInvitationStore((s) =>
    ledgerId ? (s.pendingFetching[ledgerId] ?? false) : false
  )
  const pendingFetchedAt = useInvitationStore((s) =>
    ledgerId ? s.pendingFetchedAt[ledgerId] : undefined
  )
  const cachedPending = useInvitationStore((s) =>
    ledgerId ? s.pendingInvitations[ledgerId] : undefined
  )
  const pendingFetchError = useInvitationStore((s) =>
    ledgerId ? (s.pendingFetchErrors[ledgerId] ?? null) : null
  )
  const fetchPendingInvitations = useInvitationStore((s) => s.fetchPendingInvitations)
  const sendInvitation = useInvitationStore((s) => s.sendInvitation)
  const cancelInvitationInStore = useInvitationStore((s) => s.cancelInvitation)
  const removeMemberInStore = useInvitationStore((s) => s.removeMember)
  const updateMemberRole = useInvitationStore((s) => s.updateMemberRole)

  const userId = user?.uid
  const permissions = getMemberPermissions(ledger, userId)
  const { isOwner, canInvite, canManageMembers } = permissions

  // 규칙상 대기 초대는 owner만 읽을 수 있다. 진입 시 캐시가 없거나 만료됐을 때만 읽는다.
  // 조회 중·실패는 의존성에 넣지 않아 실패해도 자동으로 반복하지 않는다([다시 시도]로만 재시도)
  useEffect(() => {
    if (!ledgerId) return
    const { pendingFetching: fetching } = useInvitationStore.getState()
    if (
      shouldFetchPending({
        isOwner,
        fetchedAt: pendingFetchedAt,
        fetching: fetching[ledgerId] ?? false,
        now: Date.now(),
        ttlMs: PENDING_INVITATION_CACHE_TTL_MS,
      })
    ) {
      void fetchPendingInvitations(ledgerId)
    }
  }, [ledgerId, isOwner, pendingFetchedAt, fetchPendingInvitations])

  const pendingError = isOwner ? pendingFetchError : null
  const retryPending = useCallback(async () => {
    if (ledgerId && isOwner && shouldRetryFetch(pendingError, pendingFetching)) {
      await fetchPendingInvitations(ledgerId)
    }
  }, [ledgerId, isOwner, pendingError, pendingFetching, fetchPendingInvitations])

  const pendingInvitations = isOwner ? (cachedPending ?? EMPTY_INVITATIONS) : EMPTY_INVITATIONS
  const memberCount = ledger?.members.length ?? 0
  const pendingKnown = !isOwner || (cachedPending !== undefined && !pendingError)
  const usage = computeMemberUsage(memberCount, pendingInvitations.length, isOwner, pendingKnown)

  const members = useMemo<MemberRow[]>(
    () =>
      (ledger?.members ?? []).map((m) => ({
        ...m,
        isMe: m.userId === userId,
        canModify: canModifyMember(m, { isOwner, canInvite, canManageMembers }, userId),
      })),
    [ledger?.members, userId, isOwner, canInvite, canManageMembers]
  )

  const checkEmail = useCallback(
    (email: string) =>
      checkInviteEmail({
        email,
        memberEmails: ledger?.members.map((m) => m.email) ?? [],
        pendingEmails: pendingInvitations.map((i) => i.email),
        isFull: usage.isFull,
      }),
    [ledger?.members, pendingInvitations, usage.isFull]
  )

  const refreshLedgers = useCallback(async () => {
    if (userId) await fetchLedgers(userId)
  }, [userId, fetchLedgers])

  const changeRole = useCallback<UseMembersResult['changeRole']>(
    async (targetId, role) => {
      const target = ledger?.members.find((m) => m.userId === targetId)
      if (!ledgerId || !target || !canModifyMember(target, permissions, userId)) {
        return failure('권한을 바꿀 수 없어요')
      }
      try {
        await updateMemberRole(ledgerId, targetId, role)
        await refreshLedgers()
        return { ok: true }
      } catch {
        return failure('권한을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    },
    [ledger, ledgerId, permissions, userId, updateMemberRole, refreshLedgers]
  )

  const removeMember = useCallback<UseMembersResult['removeMember']>(
    async (targetId) => {
      const target = ledger?.members.find((m) => m.userId === targetId)
      if (!ledgerId || !target || !canModifyMember(target, permissions, userId)) {
        return failure('멤버를 내보낼 수 없어요')
      }
      try {
        await removeMemberInStore(ledgerId, targetId)
        await refreshLedgers()
        return { ok: true }
      } catch {
        return failure('멤버를 내보내지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    },
    [ledger, ledgerId, permissions, userId, removeMemberInStore, refreshLedgers]
  )

  const invite = useCallback<UseMembersResult['invite']>(
    async (email, role) => {
      if (!ledger || !user || !canInvite) return failure('초대할 권한이 없어요')
      const check = checkEmail(email)
      if (!check.canSubmit) return failure(check.message ?? '이메일을 입력해 주세요')
      try {
        await sendInvitation(
          ledger.id,
          ledger.name,
          normalizeEmail(email),
          role,
          user.uid,
          user.displayName || user.email || '알 수 없음'
        )
        return { ok: true }
      } catch (error) {
        return failure(getInviteErrorMessage(error))
      }
    },
    [ledger, user, canInvite, checkEmail, sendInvitation]
  )

  const cancelInvitation = useCallback<UseMembersResult['cancelInvitation']>(
    async (invitationId) => {
      if (!ledgerId || !canInvite) return failure('초대를 취소할 권한이 없어요')
      try {
        await cancelInvitationInStore(invitationId, ledgerId)
        return { ok: true }
      } catch {
        return failure('초대를 취소하지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    },
    [ledgerId, canInvite, cancelInvitationInStore]
  )

  return {
    ...permissions,
    ledger,
    notFound: !ledger,
    members,
    pendingInvitations,
    usage,
    loading,
    pendingLoading: isOwner && pendingFetching,
    pendingKnown,
    pendingError,
    retryPending,
    checkEmail,
    changeRole,
    removeMember,
    invite,
    cancelInvitation,
  }
}
