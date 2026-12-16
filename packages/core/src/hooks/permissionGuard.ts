import type { MemberRole } from '../types'

/** view: 모든 멤버, edit: owner·editor, manage: owner만 */
export type RequiredPermission = 'view' | 'edit' | 'manage'

export type GuardDenyReason = 'no-ledger' | 'insufficient'

export type PermissionGuardResult =
  | { allowed: true; role: MemberRole }
  | { allowed: false; role: MemberRole | null; reason: GuardDenyReason }

const ALLOWED_ROLES: Record<RequiredPermission, readonly MemberRole[]> = {
  view: ['owner', 'editor', 'viewer'],
  edit: ['owner', 'editor'],
  manage: ['owner'],
}

/** role이 필요한 권한을 만족하는지 판정하는 순수 함수 */
export function evaluatePermission(
  role: MemberRole | null,
  required: RequiredPermission
): PermissionGuardResult {
  if (!role) return { allowed: false, role: null, reason: 'no-ledger' }
  if (!ALLOWED_ROLES[required].includes(role)) {
    return { allowed: false, role, reason: 'insufficient' }
  }
  return { allowed: true, role }
}
