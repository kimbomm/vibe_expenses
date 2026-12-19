import { useCallback, useEffect, useMemo } from 'react'
import { useAuthStore } from '../../../entities/user/model/store'
import { useInvitationStore } from '../../../entities/invitation/model/store'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { failure, type ActionResult } from '../../../lib/actionResult'
import { shouldRetryFetch } from '../../../lib/fetchRetry'
import type { Invitation } from '../../../types'
import { splitReceivedInvitations } from '../lib/splitInvitations'

export const ACCEPT_ERROR_MESSAGE =
  '초대를 수락하지 못했어요. 이미 취소됐거나 처리된 초대일 수 있어요'

export interface UseReceivedInvitationsResult {
  pending: Invitation[]
  past: Invitation[]
  loading: boolean
  /** 받은 초대 조회 실패 문구(없으면 null). 수락·거절 실패와는 별개 */
  error: string | null
  /** 실패한 받은 초대 조회를 1회 다시 한다. 오류가 없거나 조회 중이면 아무것도 하지 않는다 */
  retry: () => Promise<void>
  /** 받은 초대 목록 다시 조회("목록 새로고침" 버튼. 수락 실패 뒤에 쓴다) */
  refresh: () => Promise<void>
  /** 수락(기존 batch 흐름: 멤버 추가와 초대 상태 변경이 한 번에). 성공하면 그 가계부 id를 돌려준다 */
  accept: (
    invitation: Invitation
  ) => Promise<ActionResult<{ ledgerId: string; ledgerName: string }>>
  /** 거절(확인 없음) */
  reject: (invitationId: string) => Promise<ActionResult>
}

/**
 * 받은 초대 목록·수락·거절. 읽기: 화면에 들어올 때 받은 초대 1회 조회(이메일 단위),
 * 수락 뒤에는 가계부 목록을 1회 다시 읽는다(새 멤버로 들어간 가계부 반영).
 */
export function useReceivedInvitations(): UseReceivedInvitationsResult {
  const user = useAuthStore((s) => s.user)
  const received = useInvitationStore((s) => s.receivedInvitations)
  const loading = useInvitationStore((s) => s.loading)
  const error = useInvitationStore((s) => s.receivedFetchError)
  const fetchReceived = useInvitationStore((s) => s.fetchReceivedInvitations)
  const acceptInStore = useInvitationStore((s) => s.acceptInvitation)
  const rejectInStore = useInvitationStore((s) => s.rejectInvitation)
  const fetchLedgers = useLedgerStore((s) => s.fetchLedgers)

  const email = user?.email

  useEffect(() => {
    if (email) fetchReceived(email)
  }, [email, fetchReceived])

  const { pending, past } = useMemo(() => splitReceivedInvitations(received), [received])

  const refresh = useCallback(async () => {
    if (email) await fetchReceived(email)
  }, [email, fetchReceived])

  const retry = useCallback(async () => {
    if (email && shouldRetryFetch(error, loading)) await fetchReceived(email)
  }, [email, error, loading, fetchReceived])

  const accept = useCallback<UseReceivedInvitationsResult['accept']>(
    async (invitation) => {
      if (!user?.email || !user.uid) return failure('로그인이 필요해요')
      try {
        await acceptInStore(invitation.id, user.uid, user.displayName || user.email, user.email)
        await fetchLedgers(user.uid)
        return { ok: true, ledgerId: invitation.ledgerId, ledgerName: invitation.ledgerName }
      } catch {
        return failure(ACCEPT_ERROR_MESSAGE)
      }
    },
    [user, acceptInStore, fetchLedgers]
  )

  const reject = useCallback<UseReceivedInvitationsResult['reject']>(
    async (invitationId) => {
      if (!user?.email) return failure('로그인이 필요해요')
      try {
        await rejectInStore(invitationId, user.email)
        return { ok: true }
      } catch {
        return failure('초대를 거절하지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    },
    [user, rejectInStore]
  )

  return { pending, past, loading, error, retry, refresh, accept, reject }
}
