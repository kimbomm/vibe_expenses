import { useLedgerPermission } from './useLedgerPermission'
import {
  evaluatePermission,
  type PermissionGuardResult,
  type RequiredPermission,
} from './permissionGuard'

/**
 * 라우트·화면 가드용. 필요한 권한을 만족하지 않으면 allowed: false를 돌려준다.
 * 예: `const guard = usePermissionGuard(ledgerId, 'edit'); if (!guard.allowed) return <ErrorPage />`
 * 서버 규칙(firestore.rules)을 대체하지 않는 UI 제어용이다.
 */
export function usePermissionGuard(
  ledgerId: string | undefined,
  required: RequiredPermission
): PermissionGuardResult {
  const { role } = useLedgerPermission(ledgerId)
  return evaluatePermission(role, required)
}
