import type { ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

export interface TabBarItem {
  key: string
  label: string
  icon: ReactNode
  /** 배지 숫자(0이면 숨김) */
  badge?: number
}

interface TabBarProps {
  items: TabBarItem[]
  /** 현재 탭. 어느 탭도 아니면 undefined */
  activeKey?: string
  onSelect: (key: string) => void
}

/** 높이 56px + 하단 safe-area. 항목 4개 기준 */
export function TabBar({ items, activeKey, onSelect }: TabBarProps) {
  return (
    <nav
      aria-label="주요 화면"
      className="fixed inset-x-0 bottom-0 z-tabbar flex h-tabbar border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      {items.map((item) => {
        const active = item.key === activeKey
        return (
          <button
            key={item.key}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(item.key)}
            className={cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-caption font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset',
              active ? 'font-bold text-primary-ink' : 'text-muted-foreground'
            )}
          >
            <span
              className={cn(
                'relative flex h-[30px] w-14 items-center justify-center rounded-full transition-colors duration-(--motion-fast)',
                active && 'bg-primary/15'
              )}
            >
              {item.icon}
              {item.badge ? (
                <span className="absolute top-0 right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-expense px-1 text-[10px] font-bold text-white dark:text-background">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              ) : null}
            </span>
            {item.label}
          </button>
        )
      })}
    </nav>
  )
}
