import { createBrowserRouter, Navigate } from 'react-router-dom'
import { HOME_REDIRECT, LOGIN_PATH, ROUTE_PATHS, type RouteKey } from '@vibe/core/config/routePaths'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { LayoutDesktop } from './widgets/layout/main-layout/ui/LayoutDesktop'
import { LoginPageDesktop } from './pages/auth/LoginPage.desktop'
import { LedgersPageDesktop } from './pages/ledgers/LedgersPage.desktop'
import { LedgerFormPageDesktop } from './pages/ledgers/LedgerFormPage.desktop'
import { DashboardPageDesktop } from './pages/dashboard/DashboardPage.desktop'
import { TransactionsPageDesktop } from './pages/transactions/TransactionsPage.desktop'
import { TransactionFormPageDesktop } from './pages/transactions/TransactionFormPage.desktop'
import { ImportTransactionPageDesktop } from './pages/transactions/ImportTransactionPage.desktop'
import { ExportTransactionPageDesktop } from './pages/transactions/ExportTransactionPage.desktop'
import { AssetsPageDesktop } from './pages/assets/AssetsPage.desktop'
import { AssetFormPageDesktop } from './pages/assets/AssetFormPage.desktop'
import { AssetDetailPageDesktop } from './pages/assets/AssetDetailPage.desktop'
import { ExportAssetPageDesktop } from './pages/assets/ExportAssetPage.desktop'
import { StatisticsPageDesktop } from './pages/statistics/StatisticsPage.desktop'
import { SettingsPageDesktop } from './pages/settings/SettingsPage.desktop'
import { CategoriesPageDesktop } from './pages/settings/CategoriesPage.desktop'
import { ImportCategoryPageDesktop } from './pages/settings/ImportCategoryPage.desktop'
import { MembersPageDesktop } from './pages/members/MembersPage.desktop'
import { InvitationsPageDesktop } from './pages/invitations/InvitationsPage.desktop'
import { TransactionSearchPageDesktop } from './pages/search/TransactionSearchPage.desktop'

// 경로는 @vibe/core의 ROUTE_PATHS를 두 셸이 공유한다. 키가 하나라도 빠지면 컴파일 오류가 난다
const screens: Record<RouteKey, React.ReactElement> = {
  ledgers: <LedgersPageDesktop />,
  ledgerNew: <LedgerFormPageDesktop />,
  ledgerEdit: <LedgerFormPageDesktop />,
  dashboard: <DashboardPageDesktop />,
  transactions: <TransactionsPageDesktop />,
  transactionNew: <TransactionFormPageDesktop />,
  transactionEdit: <TransactionFormPageDesktop />,
  transactionImport: <ImportTransactionPageDesktop />,
  transactionExport: <ExportTransactionPageDesktop />,
  assets: <AssetsPageDesktop />,
  assetNew: <AssetFormPageDesktop />,
  assetEdit: <AssetFormPageDesktop />,
  assetDetail: <AssetDetailPageDesktop />,
  assetExport: <ExportAssetPageDesktop />,
  statistics: <StatisticsPageDesktop />,
  settings: <SettingsPageDesktop />,
  categories: <CategoriesPageDesktop />,
  categoryImport: <ImportCategoryPageDesktop />,
  members: <MembersPageDesktop />,
  invitations: <InvitationsPageDesktop />,
  search: <TransactionSearchPageDesktop />,
}

export const router = createBrowserRouter([
  { path: LOGIN_PATH, element: <LoginPageDesktop /> },
  {
    path: '/',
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
