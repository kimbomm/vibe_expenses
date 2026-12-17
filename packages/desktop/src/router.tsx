import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import {
  HOME_REDIRECT,
  LOGIN_PATH,
  PUBLIC_ROUTE_KEYS,
  ROUTE_PATHS,
  type ProtectedRouteKey,
} from '@vibe/core/config/routePaths'
import type { RequiredPermission } from '@vibe/core/hooks/permissionGuard'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { LedgerRouteGuard } from './auth/LedgerRouteGuard'
import { LayoutDesktop } from './widgets/layout/main-layout/ui/LayoutDesktop'
import { RouteError } from './shared/RouteError'
import { ScreenLoading } from './shared/ScreenLoading'

// 레이아웃·인증 가드는 정적으로, 나머지 화면은 React.lazy로 나눈다(결정 12). 로그인도 lazy(PR-2).
// xlsx(가져오기·내보내기)와 recharts(대시보드·통계)는 해당 화면이 열릴 때 내려받는다
const NotFoundPageDesktop = lazy(() =>
  import('./pages/errors/NotFoundPage.desktop').then((m) => ({ default: m.NotFoundPageDesktop }))
)
const LedgersPageDesktop = lazy(() =>
  import('./pages/ledgers/LedgersPage.desktop').then((m) => ({ default: m.LedgersPageDesktop }))
)
const LedgerFormPageDesktop = lazy(() =>
  import('./pages/ledgers/LedgerFormPage.desktop').then((m) => ({
    default: m.LedgerFormPageDesktop,
  }))
)
const DashboardPageDesktop = lazy(() =>
  import('./pages/dashboard/DashboardPage.desktop').then((m) => ({
    default: m.DashboardPageDesktop,
  }))
)
const TransactionsPageDesktop = lazy(() =>
  import('./pages/transactions/TransactionsPage.desktop').then((m) => ({
    default: m.TransactionsPageDesktop,
  }))
)
const TransactionFormPageDesktop = lazy(() =>
  import('./pages/transactions/TransactionFormPage.desktop').then((m) => ({
    default: m.TransactionFormPageDesktop,
  }))
)
const ImportTransactionPageDesktop = lazy(() =>
  import('./pages/transactions/ImportTransactionPage.desktop').then((m) => ({
    default: m.ImportTransactionPageDesktop,
  }))
)
const ExportTransactionPageDesktop = lazy(() =>
  import('./pages/transactions/ExportTransactionPage.desktop').then((m) => ({
    default: m.ExportTransactionPageDesktop,
  }))
)
const AssetsPageDesktop = lazy(() =>
  import('./pages/assets/AssetsPage.desktop').then((m) => ({ default: m.AssetsPageDesktop }))
)
const AssetFormPageDesktop = lazy(() =>
  import('./pages/assets/AssetFormPage.desktop').then((m) => ({ default: m.AssetFormPageDesktop }))
)
const AssetDetailPageDesktop = lazy(() =>
  import('./pages/assets/AssetDetailPage.desktop').then((m) => ({
    default: m.AssetDetailPageDesktop,
  }))
)
const ExportAssetPageDesktop = lazy(() =>
  import('./pages/assets/ExportAssetPage.desktop').then((m) => ({
    default: m.ExportAssetPageDesktop,
  }))
)
const StatisticsPageDesktop = lazy(() =>
  import('./pages/statistics/StatisticsPage.desktop').then((m) => ({
    default: m.StatisticsPageDesktop,
  }))
)
const SettingsPageDesktop = lazy(() =>
  import('./pages/settings/SettingsPage.desktop').then((m) => ({ default: m.SettingsPageDesktop }))
)
const CategoriesPageDesktop = lazy(() =>
  import('./pages/settings/CategoriesPage.desktop').then((m) => ({
    default: m.CategoriesPageDesktop,
  }))
)
const ImportCategoryPageDesktop = lazy(() =>
  import('./pages/settings/ImportCategoryPage.desktop').then((m) => ({
    default: m.ImportCategoryPageDesktop,
  }))
)
const MembersPageDesktop = lazy(() =>
  import('./pages/members/MembersPage.desktop').then((m) => ({ default: m.MembersPageDesktop }))
)
const InvitationsPageDesktop = lazy(() =>
  import('./pages/invitations/InvitationsPage.desktop').then((m) => ({
    default: m.InvitationsPageDesktop,
  }))
)
const TransactionSearchPageDesktop = lazy(() =>
  import('./pages/search/TransactionSearchPage.desktop').then((m) => ({
    default: m.TransactionSearchPageDesktop,
  }))
)

// 로그인 화면은 로그인한 채 여는 일이 대부분이라 첫 JS에서 뺀다(초기 로드 기준선 유지, PR-2).
// 처음 오는 사용자만 이 작은 청크를 한 번 더 받는다
const LoginPageDesktop = lazy(() =>
  import('./pages/auth/LoginPage.desktop').then((m) => ({ default: m.LoginPageDesktop }))
)

// 이용약관·개인정보 처리방침: 로그인 없이 열리는 공개 문서(보호 라우트 밖)
const LegalDocPageDesktop = lazy(() =>
  import('./pages/legal/LegalDocPage.desktop').then((m) => ({ default: m.LegalDocPageDesktop }))
)

// 경로는 @vibe/core의 ROUTE_PATHS를 두 셸이 공유한다. 키가 하나라도 빠지면 컴파일 오류가 난다
const screens: Record<ProtectedRouteKey, React.ReactElement> = {
  ledgers: (
    <Suspense fallback={<ScreenLoading />}>
      <LedgersPageDesktop />
    </Suspense>
  ),
  ledgerNew: (
    <Suspense fallback={<ScreenLoading />}>
      <LedgerFormPageDesktop />
    </Suspense>
  ),
  ledgerEdit: (
    <Suspense fallback={<ScreenLoading />}>
      <LedgerFormPageDesktop />
    </Suspense>
  ),
  dashboard: (
    <Suspense fallback={<ScreenLoading />}>
      <DashboardPageDesktop />
    </Suspense>
  ),
  transactions: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionsPageDesktop />
    </Suspense>
  ),
  transactionNew: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionFormPageDesktop />
    </Suspense>
  ),
  transactionEdit: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionFormPageDesktop />
    </Suspense>
  ),
  transactionImport: (
    <Suspense fallback={<ScreenLoading />}>
      <ImportTransactionPageDesktop />
    </Suspense>
  ),
  transactionExport: (
    <Suspense fallback={<ScreenLoading />}>
      <ExportTransactionPageDesktop />
    </Suspense>
  ),
  assets: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetsPageDesktop />
    </Suspense>
  ),
  assetNew: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetFormPageDesktop />
    </Suspense>
  ),
  assetEdit: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetFormPageDesktop />
    </Suspense>
  ),
  assetDetail: (
    <Suspense fallback={<ScreenLoading />}>
      <AssetDetailPageDesktop />
    </Suspense>
  ),
  assetExport: (
    <Suspense fallback={<ScreenLoading />}>
      <ExportAssetPageDesktop />
    </Suspense>
  ),
  statistics: (
    <Suspense fallback={<ScreenLoading />}>
      <StatisticsPageDesktop />
    </Suspense>
  ),
  settings: (
    <Suspense fallback={<ScreenLoading />}>
      <SettingsPageDesktop />
    </Suspense>
  ),
  categories: (
    <Suspense fallback={<ScreenLoading />}>
      <CategoriesPageDesktop />
    </Suspense>
  ),
  categoryImport: (
    <Suspense fallback={<ScreenLoading />}>
      <ImportCategoryPageDesktop />
    </Suspense>
  ),
  members: (
    <Suspense fallback={<ScreenLoading />}>
      <MembersPageDesktop />
    </Suspense>
  ),
  invitations: (
    <Suspense fallback={<ScreenLoading />}>
      <InvitationsPageDesktop />
    </Suspense>
  ),
  search: (
    <Suspense fallback={<ScreenLoading />}>
      <TransactionSearchPageDesktop />
    </Suspense>
  ),
}

// 라우트 단위 권한. 키를 빠뜨리면 컴파일 오류가 난다. null은 가계부와 무관한 화면(가드 없음)
// view: 모든 멤버, edit: owner·editor(입력·수정), manage: owner. 멤버가 아닌 가계부 주소는 모두 '권한 없음'
const requiredPermission: Record<ProtectedRouteKey, RequiredPermission | null> = {
  ledgers: null,
  ledgerNew: null,
  ledgerEdit: 'manage',
  dashboard: 'view',
  transactions: 'view',
  transactionNew: 'edit',
  transactionEdit: 'edit',
  transactionImport: 'edit',
  transactionExport: 'view',
  assets: 'view',
  assetNew: 'edit',
  assetEdit: 'edit',
  assetDetail: 'view',
  assetExport: 'view',
  statistics: 'view',
  settings: null,
  categories: 'view',
  categoryImport: 'edit',
  members: 'view',
  invitations: null,
  search: null,
}

function guarded(key: ProtectedRouteKey) {
  const required = requiredPermission[key]
  return required ? (
    <LedgerRouteGuard require={required}>{screens[key]}</LedgerRouteGuard>
  ) : (
    screens[key]
  )
}

export const router = createBrowserRouter([
  {
    path: LOGIN_PATH,
    errorElement: <RouteError />,
    element: (
      <Suspense fallback={<ScreenLoading />}>
        <LoginPageDesktop />
      </Suspense>
    ),
  },
  ...PUBLIC_ROUTE_KEYS.map((key) => ({
    path: `/${ROUTE_PATHS[key]}`,
    errorElement: <RouteError />,
    element: (
      <Suspense fallback={<ScreenLoading />}>
        <LegalDocPageDesktop docKey={key} />
      </Suspense>
    ),
  })),
  {
    path: '/',
    errorElement: <RouteError />,
    element: (
      <ProtectedRoute>
        <LayoutDesktop />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to={HOME_REDIRECT} replace /> },
      ...(Object.keys(screens) as ProtectedRouteKey[]).map((key) => ({
        path: ROUTE_PATHS[key],
        element: guarded(key),
      })),
      // 정의되지 않은 주소는 404 (권한 없음과 다른 화면)
      {
        path: '*',
        element: (
          <Suspense fallback={<ScreenLoading />}>
            <NotFoundPageDesktop />
          </Suspense>
        ),
      },
    ],
  },
])
