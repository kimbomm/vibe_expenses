import type { Invitation } from '../../../types'

/** 지난 초대는 최근 5건만 보여 준다(기존 화면과 같다) */
export const PAST_INVITATIONS_LIMIT = 5

/** 받은 초대를 대기 중/지난 초대로 나눈다(순수 함수) */
export function splitReceivedInvitations(invitations: Invitation[]): {
  pending: Invitation[]
  past: Invitation[]
} {
  return {
    pending: invitations.filter((i) => i.status === 'pending'),
    past: invitations.filter((i) => i.status !== 'pending').slice(0, PAST_INVITATIONS_LIMIT),
  }
}
