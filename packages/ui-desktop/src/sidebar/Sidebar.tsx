import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Kbd } from '../shortcut'

export interface SidebarItem {
  key: string
  label: string
  to: string
  icon: LucideIcon
  active: boolean
  /** 단축키 표시. 접힌 상태에서는 숨긴다 */
  shortcut?: string
  /** 가계부가 없을 때처럼 이동할 수 없는 항목 */
  disabled?: boolean
}

interface SidebarProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  /** 접기 버튼을 감춘다(좁은 화면에서 자동으로 접힌 경우) */
  hideToggle?: boolean
  /** 맨 위. 가계부 전환 */
  header: ReactNode
  /** 위 그룹(가계부 안 화면) */
  primaryItems: SidebarItem[]
  /** 아래 그룹(관리) */
  secondaryItems: SidebarItem[]
  /** 맨 아래 영역(설치 카드 등). 접힌 상태에서는 렌더하지 않는다 */
  footer?: ReactNode
}

function NavItem({ item, collapsed }: { item: SidebarItem; collapsed: boolean }) {
  const Icon = item.icon
  const className = cn(
    'flex h-9 items-center gap-3 rounded-md px-3 text-body-d font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
    collapsed && 'justify-center px-0',
    item.active
      ? 'bg-background font-bold text-foreground shadow-sm'
      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
    item.disabled && 'pointer-events-none opacity-50'
  )
  const content = (
    <>
      <Icon
        className={cn('h-[18px] w-[18px] shrink-0', item.active && 'text-primary-ink')}
        aria-hidden="true"
      />
      {collapsed ? <span className="sr-only">{item.label}</span> : <span>{item.label}</span>}
      {!collapsed && item.shortcut ? (
        <Kbd className="ml-auto bg-transparent">{item.shortcut}</Kbd>
      ) : null}
    </>
  )

  if (item.disabled) {
    return (
      <span className={className} aria-disabled="true" title="가계부를 먼저 만들어 주세요">
        {content}
      </span>
    )
  }
  return (
    <Link
      to={item.to}
      className={className}
      aria-current={item.active ? 'page' : undefined}
      title={collapsed ? item.label : undefined}
    >
      {content}
    </Link>
  )
}

/** PC 사이드바. 펼침 240px, 접힘 64px(토큰 w-sidebar, w-sidebar-collapsed) */
export function Sidebar({
  collapsed,
  onToggleCollapsed,
  hideToggle,
  header,
  primaryItems,
  secondaryItems,
  footer,
}: SidebarProps) {
  return (
    <aside
      className={cn(
        'sticky top-0 z-20 flex h-screen shrink-0 flex-col gap-0.5 border-r bg-secondary/50 p-3 transition-[width] duration-(--motion-base) motion-reduce:transition-none',
        collapsed ? 'w-sidebar-collapsed items-stretch' : 'w-sidebar'
      )}
    >
      <div className="mb-2">{header}</div>
      <nav aria-label="주 메뉴" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        {primaryItems.map((item) => (
          <NavItem key={item.key} item={item} collapsed={collapsed} />
        ))}
        <hr className="my-3 border-border" />
        {secondaryItems.map((item) => (
          <NavItem key={item.key} item={item} collapsed={collapsed} />
        ))}
      </nav>
      {!collapsed ? footer : null}
      {hideToggle ? null : (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
          title={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
          className={cn(
            'mt-1 flex h-9 items-center gap-3 rounded-md px-3 text-body-d font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
            collapsed && 'justify-center px-0'
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden="true" />
          ) : (
            <>
              <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>접기</span>
            </>
          )}
        </button>
      )}
    </aside>
  )
}
