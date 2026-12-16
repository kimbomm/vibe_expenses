import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { HOME_REDIRECT, LOGIN_PATH, ROUTE_PATHS, type RouteKey } from '@vibe/core/config/routePaths'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { LayoutDesktop } from './widgets/layout/main-layout/ui/LayoutDesktop'
import { RouteError } from './shared/RouteError'
import { ScreenLoading } from './shared/ScreenLoading'
import { LoginPageDesktop } from './pages/auth/LoginPage.desktop'

// 첫 화면(로그인)과 레이아웃·인증 가드는 정적으로, 나머지 화면은 React.lazy로 나눈다(결정 12).
// xlsx(가져오기·내보내기)와 recharts(대시보드·통계)는 해당 화면이 열릴 때 내려받는다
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

// 경로는 @vibe/core의 ROUTE_PATHS를 두 셸이 공유한다. 키가 하나라도 빠지면 컴파일 오류가 난다
const screens: Record<RouteKey, React.ReactElement> = {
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

export const router = createBrowserRouter([
  { path: LOGIN_PATH, errorElement: <RouteError />, element: <LoginPageDesktop /> },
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
      ...(Object.keys(screens) as RouteKey[]).map((key) => ({
        path: ROUTE_PATHS[key],
        element: screens[key],
      })),
    ],
  },
])
