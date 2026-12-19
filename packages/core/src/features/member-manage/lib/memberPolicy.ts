import { getMemberUsage, type MemberUsage } from '../../../entities/invitation/model/memberLimit'
import type { Ledger, Member, MemberRole } from '../../../types'

export type InvitableRole = Exclude<MemberRole, 'owner'>

/** 초대 시 기본 권한은 "편집 가능"(editor) */
export const DEFAULT_INVITE_ROLE: InvitableRole = 'editor'

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: '소유자',
  editor: '편집 가능',
  viewer: '보기 전용',
}

export const ROLE_DESCRIPTIONS: Record<MemberRole, string> = {
  owner: '멤버와 가계부 설정도 관리해요',
  editor: '거래·자산·카테고리를 추가하고 고칠 수 있어요',
  viewer: '볼 수만 있고 고칠 수 없어요',
}

export interface MemberPermissions {
  isOwner: boolean
  /** 이메일 초대·대기 초대 취소·대기 초대 조회. 규칙상 owner만(isValidNewInvitation) */
  canInvite: boolean
  /** 권한 변경·멤버 내보내기. owner만 */
  canManageMembers: boolean
}

/** ownerId 기준. editor·viewer는 초대와 관리를 할 수 없다(firestore.rules 기준) */
export function getMemberPermissions(
  ledger: Pick<Ledger, 'ownerId'> | undefined,
  userId: string | undefined
): MemberPermissions {
  const isOwner = !!ledger && !!userId && ledger.ownerId === userId
  return { isOwner, canInvite: isOwner, canManageMembers: isOwner }
}

/**
 * 인원 사용량 = 멤버 + 대기 초대. 대기 초대는 owner만 읽을 수 있어
 * owner가 아니면 대기 초대 수를 0으로 센다. owner여도 조회 전·실패(pendingKnown=false)면
 * 대기 초대 수를 모르므로 known=false로 두고 가득 참 판정은 멤버 수만 쓴다.
 */
export function computeMemberUsage(
  memberCount: number,
  pendingCount: number,
  isOwner: boolean,
  pendingKnown = true
): MemberUsage {
  return getMemberUsage(memberCount, isOwner ? pendingCount : 0, !isOwner || pendingKnown)
}

/** 권한 변경·내보내기 대상이 될 수 있는 멤버인가(owner 본인 제외, 자기 자신 제외) */
export function canModifyMember(
  member: Pick<Member, 'userId' | 'role'>,
  permissions: MemberPermissions,
  userId: string | undefined
): boolean {
  return permissions.canManageMembers && member.role !== 'owner' && member.userId !== userId
}
