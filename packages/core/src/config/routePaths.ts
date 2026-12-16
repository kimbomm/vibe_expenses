/**
 * 두 셸(mobile, desktop)이 공유하는 URL 규칙.
 * 각 셸의 router는 이 표의 모든 키에 화면을 연결해야 한다(Record 타입으로 강제).
 * 경로를 바꾸거나 추가하면 두 셸이 함께 컴파일 오류가 나므로 딥링크가 어긋날 수 없다.
 * 값은 `/` 아래 보호 라우트의 자식 경로(상대)이고, `login`만 최상위 절대 경로다.
 */
export const LOGIN_PATH = '/login'

export const ROUTE_PATHS = {
  ledgers: 'ledgers',
  ledgerNew: 'ledgers/new',
  ledgerEdit: 'ledgers/:ledgerId/edit',
  dashboard: 'ledgers/:ledgerId/dashboard',
  transactions: 'ledgers/:ledgerId/transactions',
  transactionNew: 'ledgers/:ledgerId/transactions/new',
  transactionEdit: 'ledgers/:ledgerId/transactions/:transactionId/edit',
  transactionImport: 'ledgers/:ledgerId/transactions/import',
  transactionExport: 'ledgers/:ledgerId/transactions/export',
  assets: 'ledgers/:ledgerId/assets',
  assetNew: 'ledgers/:ledgerId/assets/new',
  assetEdit: 'ledgers/:ledgerId/assets/:assetId/edit',
  assetDetail: 'ledgers/:ledgerId/assets/:assetId',
  assetExport: 'ledgers/:ledgerId/assets/export',
  statistics: 'ledgers/:ledgerId/statistics',
  settings: 'settings',
  categories: 'ledgers/:ledgerId/settings/categories',
  categoryImport: 'ledgers/:ledgerId/settings/categories/import',
  members: 'ledgers/:ledgerId/members',
  invitations: 'invitations',
  search: 'search',
} as const

export type RouteKey = keyof typeof ROUTE_PATHS

/** 인덱스(`/`) 접속 시 이동할 곳 */
export const HOME_REDIRECT = '/ledgers'
