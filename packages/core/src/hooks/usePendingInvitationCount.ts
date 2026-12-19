import { useInvitationStore } from '../entities/invitation'

/**
 * 받은 초대 중 대기 수. 값은 useInvitationStore.pendingCount를 읽기만 한다.
 * 조회(fetchPendingCount)는 셸 레이아웃(LayoutMobile, TopbarDesktop)이 로그인 후 1회 하므로
 * 이 훅은 Firestore 읽기를 늘리지 않는다.
 */
export function usePendingInvitationCount(): number {
  return useInvitationStore((state) => state.pendingCount)
}
