import { lazy, Suspense, type ComponentProps, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import type { RequiredPermission } from '@vibe/core/hooks/permissionGuard'
import { usePermissionGuard } from '@vibe/core/hooks/usePermissionGuard'

// 권한 없음 화면은 가드가 막았을 때만 필요하므로 지연 로딩한다
const ForbiddenPageDesktop = lazy(() =>
  import('../pages/errors/ForbiddenPage.desktop').then((m) => ({ default: m.ForbiddenPageDesktop }))
)

interface LedgerRouteGuardProps {
  require: RequiredPermission
  children: ReactNode
}

function GuardSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="권한 확인 중">
      <div className="h-8 w-48 rounded-md bg-secondary" />
      <div className="h-32 rounded-xl bg-secondary" />
      <div className="h-64 rounded-xl bg-secondary" />
    </div>
  )
}

/**
 * 라우트 단위 권한 가드. 가계부가 있는 주소(`:ledgerId`)에서 내 역할이 모자라면 화면을 열지 않는다.
 * 주소창으로 직접 연 경우에도 같다(보기 전용이 입력·수정 주소를 열어도 입력 UI가 뜨지 않는다).
 * 내 가계부 목록을 불러오기 전에는 판단하지 않고 스켈레톤을 보인다. UI 제어용이며 서버 판단은 firestore.rules가 한다
 */
function Forbidden(props: ComponentProps<typeof ForbiddenPageDesktop>) {
  return (
    <Suspense fallback={<GuardSkeleton />}>
      <ForbiddenPageDesktop {...props} />
    </Suspense>
  )
}

export function LedgerRouteGuard({ require, children }: LedgerRouteGuardProps) {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const user = useAuthStore((s) => s.user)
  const lastFetched = useLedgerStore((s) => s.lastFetched)
  const error = useLedgerStore((s) => s.error)
  const fetchLedgers = useLedgerStore((s) => s.fetchLedgers)
  const guard = usePermissionGuard(ledgerId, require)

  if (!ledgerId) return <>{children}</>

  if (lastFetched === null) {
    if (error && user?.uid) {
      return <Forbidden variant="check-failed" onRetry={() => fetchLedgers(user.uid)} />
    }
    return <GuardSkeleton />
  }

  if (!guard.allowed) {
    return guard.reason === 'no-ledger' ? (
      <Forbidden variant="no-ledger" />
    ) : (
      <Forbidden variant="insufficient" required={require} />
    )
  }

  return <>{children}</>
}
