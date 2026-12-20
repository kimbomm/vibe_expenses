import { useMemo } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Settings,
  Tags,
  Users,
  Wallet,
} from 'lucide-react'
import { ROUTES } from '@vibe/core/config/routes'
import { LEGACY_ROUTE_PATHS, ROUTE_PATHS, type RouteKey } from '@vibe/core/config/routePaths'
import { Sidebar, type SidebarItem } from '@vibe/ui-desktop/sidebar'
import { LedgerSwitcher } from '@vibe/ui-desktop/ledger-switcher'
import type { Ledger } from '@vibe/core/types'

interface SidebarDesktopProps {
  collapsed: boolean
  hideToggle: boolean
  onToggleCollapsed: () => void
  ledgers: Ledger[]
  current: Ledger | null
  onSwitchLedger: (ledgerId: string) => void
}

/** 경로가 해당 화면(또는 그 하위 화면)이면 활성. `/ledgers`는 하위 경로가 대부분 다른 항목이라 따로 판정한다 */
function isActive(key: RouteKey, pathname: string, ledgerId?: string) {
  if (key === 'ledgers') {
    return (
      pathname === '/ledgers' ||
      pathname === '/ledgers/new' ||
      !!matchPath(`/${LEGACY_ROUTE_PATHS.ledgerEdit}`, pathname)
    )
  }
  const match = matchPath({ path: `/${ROUTE_PATHS[key]}`, end: key === 'settings' }, pathname)
  // 접근할 수 없는 다른 가계부 주소(권한 없음)에서는 지금 가계부의 메뉴를 활성으로 칠하지 않는다
  if (match && 'ledgerId' in match.params && match.params.ledgerId !== ledgerId) return false
  return !!match
}

export function SidebarDesktop({
  collapsed,
  hideToggle,
  onToggleCollapsed,
  ledgers,
  current,
  onSwitchLedger,
}: SidebarDesktopProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const { primaryItems, secondaryItems } = useMemo(() => {
    const ledgerId = current?.id
    const noLedger = !ledgerId
    const scoped = (
      key: RouteKey,
      label: string,
      icon: SidebarItem['icon'],
      to: string,
      shortcut?: string
    ): SidebarItem => ({
      key,
      label,
      icon,
      to,
      shortcut,
      active: isActive(key, pathname, ledgerId),
      disabled: noLedger,
    })
    const id = ledgerId ?? ''
    return {
      primaryItems: [
        scoped(
          'dashboard',
          '대시보드',
          LayoutDashboard,
          noLedger ? '' : ROUTES.dashboard({ ledgerId: id }),
          'G H'
        ),
        scoped(
          'transactions',
          '거래 내역',
          ArrowRightLeft,
          noLedger ? '' : ROUTES.transactions({ ledgerId: id }),
          'G T'
        ),
        scoped(
          'statistics',
          '통계',
          BarChart3,
          noLedger ? '' : ROUTES.statistics({ ledgerId: id }),
          'G S'
        ),
        scoped('assets', '자산', Wallet, noLedger ? '' : ROUTES.assets({ ledgerId: id }), 'G A'),
      ],
      secondaryItems: [
        scoped('members', '멤버', Users, noLedger ? '' : ROUTES.members({ ledgerId: id })),
        scoped('categories', '카테고리', Tags, noLedger ? '' : ROUTES.categories({ ledgerId: id })),
        {
          key: 'ledgers',
          label: '가계부 관리',
          icon: BookOpen,
          to: ROUTES.ledgers(),
          active: isActive('ledgers', pathname),
        },
        {
          key: 'settings',
          label: '설정',
          icon: Settings,
          to: ROUTES.settings(),
          active: isActive('settings', pathname),
        },
      ] satisfies SidebarItem[],
    }
  }, [current?.id, pathname])

  return (
    <Sidebar
      collapsed={collapsed}
      hideToggle={hideToggle}
      onToggleCollapsed={onToggleCollapsed}
      primaryItems={primaryItems}
      secondaryItems={secondaryItems}
      header={
        <LedgerSwitcher
          collapsed={collapsed}
          currentId={current?.id ?? null}
          ledgers={ledgers.map((l) => ({
            id: l.id,
            name: l.name,
            meta: l.members.length > 1 ? `공유 · ${l.members.length}명` : '나만 사용',
          }))}
          onSelect={onSwitchLedger}
          onCreate={() => navigate(ROUTES.ledgerNew())}
        />
      }
    />
  )
}
