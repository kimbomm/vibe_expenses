import { createBrowserRouter, Navigate } from 'react-router-dom'
import { HOME_REDIRECT, LOGIN_PATH, ROUTE_PATHS, type RouteKey } from '@vibe/core/config/routePaths'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { LayoutMobile } from './widgets/layout/main-layout/ui/LayoutMobile'
import { LoginPageMobile } from './pages/auth/LoginPage.mobile'
import { LedgersPageMobile } from './pages/ledgers/LedgersPage.mobile'
import { LedgerFormPageMobile } from './pages/ledgers/LedgerFormPage.mobile'
import { DashboardPageMobile } from './pages/dashboard/DashboardPage.mobile'
import { TransactionsPageMobile } from './pages/transactions/TransactionsPage.mobile'
import { TransactionFormPageMobile } from './pages/transactions/TransactionFormPage.mobile'
import { ImportTransactionPageMobile } from './pages/transactions/ImportTransactionPage.mobile'
import { ExportTransactionPageMobile } from './pages/transactions/ExportTransactionPage.mobile'
import { AssetsPageMobile } from './pages/assets/AssetsPage.mobile'
import { AssetFormPageMobile } from './pages/assets/AssetFormPage.mobile'
import { AssetDetailPageMobile } from './pages/assets/AssetDetailPage.mobile'
import { ExportAssetPageMobile } from './pages/assets/ExportAssetPage.mobile'
import { StatisticsPageMobile } from './pages/statistics/StatisticsPage.mobile'
import { SettingsPageMobile } from './pages/settings/SettingsPage.mobile'
import { CategoriesPageMobile } from './pages/settings/CategoriesPage.mobile'
import { ImportCategoryPageMobile } from './pages/settings/ImportCategoryPage.mobile'
import { MembersPageMobile } from './pages/members/MembersPage.mobile'
import { InvitationsPageMobile } from './pages/invitations/InvitationsPage.mobile'
import { TransactionSearchPageMobile } from './pages/search/TransactionSearchPage.mobile'

// 경로는 @vibe/core의 ROUTE_PATHS를 두 셸이 공유한다. 키가 하나라도 빠지면 컴파일 오류가 난다
const screens: Record<RouteKey, React.ReactElement> = {
  ledgers: <LedgersPageMobile />,
  ledgerNew: <LedgerFormPageMobile />,
  ledgerEdit: <LedgerFormPageMobile />,
  dashboard: <DashboardPageMobile />,
  transactions: <TransactionsPageMobile />,
  transactionNew: <TransactionFormPageMobile />,
  transactionEdit: <TransactionFormPageMobile />,
  transactionImport: <ImportTransactionPageMobile />,
  transactionExport: <ExportTransactionPageMobile />,
  assets: <AssetsPageMobile />,
  assetNew: <AssetFormPageMobile />,
  assetEdit: <AssetFormPageMobile />,
  assetDetail: <AssetDetailPageMobile />,
  assetExport: <ExportAssetPageMobile />,
  statistics: <StatisticsPageMobile />,
  settings: <SettingsPageMobile />,
  categories: <CategoriesPageMobile />,
  categoryImport: <ImportCategoryPageMobile />,
  members: <MembersPageMobile />,
  invitations: <InvitationsPageMobile />,
  search: <TransactionSearchPageMobile />,
}

export const router = createBrowserRouter([
  { path: LOGIN_PATH, element: <LoginPageMobile /> },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <LayoutMobile />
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
