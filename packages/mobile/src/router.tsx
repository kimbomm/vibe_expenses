import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import {
  HOME_REDIRECT,
  LOGIN_PATH,
  PUBLIC_ROUTE_KEYS,
  LEGACY_ROUTE_PATHS,
  ROUTE_PATHS,
  type LegacyRouteKey,
  type ProtectedRouteKey,
} from '@vibe/core/config/routePaths'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { RouteGuard } from './auth/RouteGuard'
import { LEGACY_ROUTE_META, NOT_FOUND_META, ROUTE_META } from './config/routeMeta'
import { LayoutMobile } from './widgets/layout/main-layout/ui/LayoutMobile'
import { RouteError } from './shared/RouteError'
import { ScreenLoading } from './shared/ScreenLoading'

// 로그인 화면은 로그인한 채 여는 일이 대부분이라 첫 JS에서 뺀다(초기 로드 기준선 유지, PR-2).
// 처음 오는 사용자만 이 작은 청크를 한 번 더 받는다
const LoginPageMobile = lazy(() =>
  import('./pages/auth/LoginPage.mobile').then((m) => ({ default: m.LoginPageMobile }))
)

// 이용약관·개인정보 처리방침: 로그인 없이 열리는 공개 문서(보호 라우트 밖)
const LegalDocPageMobile = lazy(() =>
  import('./pages/legal/LegalDocPage.mobile').then((m) => ({ default: m.LegalDocPageMobile }))
)

const NotFoundPageMobile = lazy(() =>
  import('./pages/common/NotFoundPage.mobile').then((m) => ({ default: m.NotFoundPageMobile }))
)

// 레이아웃·인증 가드는 정적으로, 나머지 화면은 React.lazy로 나눈다(결정 12). 로그인도 lazy(PR-2).
// xlsx(가져오기·내보내기)와 recharts(대시보드·통계)는 해당 화면이 열릴 때 내려받는다
const LedgersPageMobile = lazy(() =>
  import('./pages/ledgers/LedgersPage.mobile').then((m) => ({ default: m.LedgersPageMobile }))
)
const DashboardPageMobile = lazy(() =>
  import('./pages/dashboard/DashboardPage.mobile').then((m) => ({ default: m.DashboardPageMobile }))
)
const TransactionsPageMobile = lazy(() =>
  import('./pages/transactions/TransactionsPage.mobile').then((m) => ({
    default: m.TransactionsPageMobile,
  }))
)
// 옛 입력 화면 주소(new, :id/edit)는 내역 목록으로 보내고 시트를 연다
const TransactionEntryRedirectMobile = lazy(() =>
  import('./pages/transactions/TransactionEntryRedirect.mobile').then((m) => ({
    default: m.TransactionEntryRedirectMobile,
  }))
)
const AssetsPageMobile = lazy(() =>
  import('./pages/assets/AssetsPage.mobile').then((m) => ({ default: m.AssetsPageMobile }))
)
// 옛 입력 화면 주소(new, :assetId/edit)는 자산 목록·상세로 보내고 시트를 연다
const AssetEntryRedirectMobile = lazy(() =>
  import('./pages/assets/AssetEntryRedirect.mobile').then((m) => ({
    default: m.AssetEntryRedirectMobile,
  }))
)
const AssetDetailPageMobile = lazy(() =>
  import('./pages/assets/AssetDetailPage.mobile').then((m) => ({
    default: m.AssetDetailPageMobile,
  }))
)
const StatisticsPageMobile = lazy(() =>
  import('./pages/statistics/StatisticsPage.mobile').then((m) => ({
    default: m.StatisticsPageMobile,
  }))
)
const SettingsPageMobile = lazy(() =>
  import('./pages/settings/SettingsPage.mobile').then((m) => ({ default: m.SettingsPageMobile }))
)
const CategoriesPageMobile = lazy(() =>
  import('./pages/settings/CategoriesPage.mobile').then((m) => ({
    default: m.CategoriesPageMobile,
  }))
)
// 옛 가져오기·내보내기 주소는 설정 > 데이터 관리 시트로 대체됐다(주소는 옛 북마크용 LEGACY_ROUTE_PATHS로 유지)
const DataManageEntryRedirectMobile = lazy(() =>
  import('./pages/settings/DataManageEntryRedirect.mobile').then((m) => ({
    default: m.DataManageEntryRedirectMobile,
  }))
)
const MembersPageMobile = lazy(() =>
  import('./pages/members/MembersPage.mobile').then((m) => ({ default: m.MembersPageMobile }))
)
const InvitationsPageMobile = lazy(() =>
  import('./pages/invitations/InvitationsPage.mobile').then((m) => ({
    default: m.InvitationsPageMobile,
  }))
)
const TransactionSearchPageMobile = lazy(() =>
  import('./pages/search/TransactionSearchPage.mobile').then((m) => ({
    default: m.TransactionSearchPageMobile,
  }))
)

// 경로는 @vibe/core의 ROUTE_PATHS를 두 셸이 공유한다. 키가 하나라도 빠지면 컴파일 오류가 난다
const screens: Record<ProtectedRouteKey, React.ReactElement> = {
  ledgers: (
    <Suspense fallback={<ScreenLoading />}>
      <LedgersPageMobile />
    </Suspense>
  ),
  // 가계부 목록을 보이면서 만들기 시트를 연다
  ledgerNew: (
    <Suspense fallback={<ScreenLoading />}>
      <LedgersPageMobile mode="new" />
    </Suspense>
  ),
  dashboard: (
    <Suspense fallback={<ScreenLoading />}>
      <DashboardPageMobile />
    </Suspense>
  ),
  transactions: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionsPageMobile />
    </Suspense>
  ),
  assets: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetsPageMobile />
    </Suspense>
  ),
  assetDetail: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetDetailPageMobile />
    </Suspense>
  ),
  statistics: (
    <Suspense fallback={<ScreenLoading />}>
      <StatisticsPageMobile />
    </Suspense>
  ),
  settings: (
    <Suspense fallback={<ScreenLoading />}>
      <SettingsPageMobile />
    </Suspense>
  ),
  categories: (
    <Suspense fallback={<ScreenLoading />}>
      <CategoriesPageMobile />
    </Suspense>
  ),
  members: (
    <Suspense fallback={<ScreenLoading />}>
      <MembersPageMobile />
    </Suspense>
  ),
  invitations: (
    <Suspense fallback={<ScreenLoading />}>
      <InvitationsPageMobile />
    </Suspense>
  ),
  search: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionSearchPageMobile />
    </Suspense>
  ),
}

// 옛 주소 표(LEGACY_ROUTE_PATHS)의 모든 키를 의미 있는 화면으로 연결한다(404 방지). 키가 빠지면 컴파일 오류.
// 운영 사용자의 옛 북마크용이며 표와 함께 다음 정리에서 삭제할 수 있다
const legacyScreens: Record<LegacyRouteKey, React.ReactElement> = {
  ledgerEdit: (
    <Suspense fallback={<ScreenLoading />}>
      <LedgersPageMobile mode="edit" />
    </Suspense>
  ),
  transactionNew: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionEntryRedirectMobile mode="new" />
    </Suspense>
  ),
  transactionEdit: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionEntryRedirectMobile mode="edit" />
    </Suspense>
  ),
  transactionImport: (
    <Suspense fallback={<ScreenLoading />}>
      <DataManageEntryRedirectMobile sheet="transactionImport" />
    </Suspense>
  ),
  transactionExport: (
    <Suspense fallback={<ScreenLoading />}>
      <DataManageEntryRedirectMobile sheet="transactionExport" />
    </Suspense>
  ),
  assetNew: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetEntryRedirectMobile mode="new" />
    </Suspense>
  ),
  assetEdit: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetEntryRedirectMobile mode="edit" />
    </Suspense>
  ),
  assetExport: (
    <Suspense fallback={<ScreenLoading />}>
      <DataManageEntryRedirectMobile sheet="assetExport" />
    </Suspense>
  ),
  categoryImport: (
    <Suspense fallback={<ScreenLoading />}>
      <DataManageEntryRedirectMobile sheet="categoryImport" />
    </Suspense>
  ),
}

export const router = createBrowserRouter([
  {
    path: LOGIN_PATH,
    errorElement: <RouteError />,
    element: (
      <Suspense fallback={<ScreenLoading />}>
        <LoginPageMobile />
      </Suspense>
    ),
  },
  ...PUBLIC_ROUTE_KEYS.map((key) => ({
    path: `/${ROUTE_PATHS[key]}`,
    errorElement: <RouteError />,
    element: (
      <Suspense fallback={<ScreenLoading />}>
        <LegalDocPageMobile docKey={key} />
      </Suspense>
    ),
  })),
  {
    path: '/',
    errorElement: <RouteError />,
    element: (
      <ProtectedRoute>
        <LayoutMobile />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to={HOME_REDIRECT} replace /> },
      // 권한 가드는 라우트마다 ROUTE_META.require로 건다. handle은 앱 바·탭 바가 읽는다
      ...(Object.keys(screens) as ProtectedRouteKey[]).map((key) => ({
        path: ROUTE_PATHS[key],
        handle: { routeKey: key, ...ROUTE_META[key] },
        element: <RouteGuard require={ROUTE_META[key].require}>{screens[key]}</RouteGuard>,
      })),
      ...(Object.keys(legacyScreens) as LegacyRouteKey[]).map((key) => ({
        path: LEGACY_ROUTE_PATHS[key],
        handle: { routeKey: key, ...LEGACY_ROUTE_META[key] },
        element: (
          <RouteGuard require={LEGACY_ROUTE_META[key].require}>{legacyScreens[key]}</RouteGuard>
        ),
      })),
      // 없는 주소는 404. 앱 바(뒤로)만 있고 탭 바는 없다
      {
        path: '*',
        handle: NOT_FOUND_META,
        element: (
          <Suspense fallback={<ScreenLoading />}>
            <NotFoundPageMobile />
          </Suspense>
        ),
      },
    ],
  },
])
