import type { LegacyRouteKey, ProtectedRouteKey, RouteKey } from '@vibe/core/config/routePaths'
import type { RequiredPermission } from '@vibe/core/hooks/permissionGuard'

export type TabKey = 'home' | 'history' | 'statistics' | 'assets'

/**
 * 셸이 라우트마다 아는 정보. router의 `handle`로 붙고 앱 바·탭 바·가드가 읽는다.
 * - tab: 하단 탭의 루트 화면. 앱 바 제목이 가계부 이름(누르면 전환)이고 탭 바가 보인다
 * - root: 탭은 아니지만 최상위 화면(가계부 목록). 앱 바 제목은 글자만이고 탭 바는 가계부가 있을 때만 보인다
 * - stack: 쌓이는 화면. 앱 바에 뒤로 화살표, 탭 바 없음
 */
export interface ShellHandle {
  routeKey: RouteKey | LegacyRouteKey | 'notFound'
  kind: 'tab' | 'root' | 'stack'
  title: string
  tab?: TabKey
  /**
   * 라우트가 요구하는 가계부 권한. 없으면 가드를 거치지 않는다(가계부와 무관한 경로).
   * 주소창으로 직접 열어도 이 권한이 없으면 화면(입력 UI)이 열리지 않는다
   */
  require?: RequiredPermission
  /** true면 셸이 앱 바를 그리지 않고 화면이 자기 앱 바를 가진다(검색 입력이 앱 바에 있는 검색 화면) */
  customBar?: boolean
  /** stack인데도 하단 탭 바를 보이고 tab을 강조한다(자산 상세) */
  keepTabBar?: boolean
}

/** 모든 RouteKey를 처리하도록 Record로 강제한다(키가 늘면 컴파일 오류) */
export const ROUTE_META: Record<ProtectedRouteKey, Omit<ShellHandle, 'routeKey'>> = {
  // 가계부 관리 목록은 쌓이는 화면(설정에서 들어온다). 탭 바가 없어 하단 고정 [가계부 만들기]와 겹치지 않는다.
  // 가계부 만들기 주소(ledgerNew)는 같은 목록에서 만들기 시트를 연다
  ledgers: { kind: 'stack', title: '가계부 관리' },
  ledgerNew: { kind: 'stack', title: '가계부 관리' },
  dashboard: { kind: 'tab', title: '홈', tab: 'home', require: 'view' },
  transactions: { kind: 'tab', title: '내역', tab: 'history', require: 'view' },
  assets: { kind: 'tab', title: '자산', tab: 'assets', require: 'view' },
  assetDetail: {
    kind: 'stack',
    title: '자산',
    tab: 'assets',
    require: 'view',
    customBar: true,
    keepTabBar: true,
  },
  statistics: { kind: 'tab', title: '통계', tab: 'statistics', require: 'view' },
  settings: { kind: 'stack', title: '설정' },
  // 앱 바는 화면이 가진다(오른쪽 `+`가 같은 바에 있어 바가 두 겹이 되지 않는다)
  categories: { kind: 'stack', title: '카테고리', require: 'view', customBar: true },
  // 앱 바 오른쪽 + (멤버 초대)가 있어 화면이 자기 앱 바를 그린다
  members: { kind: 'stack', title: '멤버', require: 'view', customBar: true },
  invitations: { kind: 'stack', title: '받은 초대' },
  search: { kind: 'stack', title: '거래 검색', customBar: true },
}

/** 옛 주소 표(LEGACY_ROUTE_PATHS)의 메타. 운영 사용자의 옛 북마크용이며 표와 함께 삭제할 수 있다. 권한 가드는 그대로 건다 */
export const LEGACY_ROUTE_META: Record<LegacyRouteKey, Omit<ShellHandle, 'routeKey'>> = {
  ledgerEdit: { kind: 'stack', title: '가계부 관리', require: 'manage' },
  transactionNew: { kind: 'stack', title: '거래 추가', require: 'edit' },
  transactionEdit: { kind: 'stack', title: '거래 수정', require: 'edit' },
  transactionImport: { kind: 'stack', title: '거래 가져오기', require: 'edit' },
  transactionExport: { kind: 'stack', title: '거래 내보내기', require: 'view' },
  assetNew: { kind: 'stack', title: '자산 추가', require: 'edit' },
  assetEdit: { kind: 'stack', title: '자산 수정', require: 'edit' },
  assetExport: { kind: 'stack', title: '자산 내보내기', require: 'view' },
  categoryImport: { kind: 'stack', title: '카테고리 가져오기', require: 'edit' },
}

export const NOT_FOUND_META: ShellHandle = {
  routeKey: 'notFound',
  kind: 'stack',
  title: '',
}
