import { lazy, Suspense, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import type { RequiredPermission } from '@vibe/core/hooks/permissionGuard'
import { usePermissionGuard } from '@vibe/core/hooks/usePermissionGuard'
import { ScreenLoading } from '../shared/ScreenLoading'

const NoAccessPageMobile = lazy(() =>
  import('../pages/common/NoAccessPage.mobile').then((m) => ({ default: m.NoAccessPageMobile }))
)

const CheckFailedPageMobile = lazy(() =>
  import('../pages/common/CheckFailedPage.mobile').then((m) => ({
    default: m.CheckFailedPageMobile,
  }))
)

interface RouteGuardProps {
  /** 이 경로를 열려면 필요한 가계부 권한. 없으면 가드 없이 통과 */
  require?: RequiredPermission
  children: ReactNode
}

/**
 * 라우트 단위 권한 가드. 주소창으로 직접 열어도 권한이 없으면 children(입력 UI)을 렌더하지 않는다.
 * 숨기는 것은 UI이고 서버 판단은 firestore.rules가 한다.
 */
export function RouteGuard({ require, children }: RouteGuardProps) {
  const { ledgerId } = useParams()
  const user = useAuthStore((state) => state.user)
  const loaded = useLedgerStore((state) => state.lastFetched !== null)
  const loading = useLedgerStore((state) => state.loading)
  const error = useLedgerStore((state) => state.error)
  const fetchLedgers = useLedgerStore((state) => state.fetchLedgers)
  const guard = usePermissionGuard(ledgerId, require ?? 'view')

  if (!require) return <>{children}</>

  // 가계부 목록을 받기 전에는 권한을 알 수 없다. 받지 못했으면 권한 없음과 구분해 다시 시도를 준다
  if (!loaded) {
    if (error && !loading) {
      return (
        <Suspense fallback={<ScreenLoading />}>
          <CheckFailedPageMobile onRetry={() => user?.uid && fetchLedgers(user.uid)} />
        </Suspense>
      )
    }
    return <ScreenLoading />
  }

  if (!guard.allowed) {
    return (
      <Suspense fallback={<ScreenLoading />}>
        <NoAccessPageMobile
          reason={
            guard.reason === 'no-ledger' ? 'no-ledger' : require === 'manage' ? 'manage' : 'edit'
          }
        />
      </Suspense>
    )
  }
  return <>{children}</>
}
