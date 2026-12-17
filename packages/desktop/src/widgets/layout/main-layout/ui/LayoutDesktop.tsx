import { lazy, Suspense, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import type { ShortcutGroup } from '@vibe/ui-desktop/shortcut'
import { ROUTES } from '@vibe/core/config/routes'
import { SidebarDesktop } from '../../sidebar/ui/SidebarDesktop'
import { TopbarDesktop } from '../../topbar/ui/TopbarDesktop'
import { useSidebarCollapsed } from '../../model/useSidebarCollapsed'
import { useCurrentLedger } from '../../model/useCurrentLedger'
import { useGlobalShortcuts } from '../../model/useGlobalShortcuts'

// 도움말 시트는 처음 열 때 내려받는다
const ShortcutSheet = lazy(() =>
  import('@vibe/ui-desktop/shortcut').then((m) => ({ default: m.ShortcutSheet }))
)

// 실제로 동작하는 단축키만 적는다. N(거래 추가)·⌘Enter(저장)는 거래 입력 드로어(PR-3)에서 추가한다
const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: '이동',
    items: [
      { keys: ['G', 'H'], label: '대시보드' },
      { keys: ['G', 'T'], label: '거래 내역' },
      { keys: ['G', 'A'], label: '자산' },
      { keys: ['G', 'S'], label: '통계' },
      { keys: ['/'], label: '거래 검색' },
    ],
  },
  {
    title: '일반',
    items: [
      { keys: ['?'], label: '단축키 도움말' },
      { keys: ['Esc'], label: '드로어·창 닫기' },
    ],
  },
]

/** PC 셸 틀: 사이드바 + 상단 바 + 본문. 본문만 스크롤하고 사이드바·상단 바는 고정한다 */
export function LayoutDesktop() {
  const navigate = useNavigate()
  const { collapsed, narrow, toggle } = useSidebarCollapsed()
  const { ledgers, current, switchLedger } = useCurrentLedger()
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  const ledgerId = current?.id
  useGlobalShortcuts({
    onHelp: () => setShortcutsOpen(true),
    onSearch: () =>
      navigate(`${ROUTES.search()}${ledgerId ? `?ledgerId=${encodeURIComponent(ledgerId)}` : ''}`),
    onGoto: ledgerId
      ? {
          h: () => navigate(ROUTES.dashboard({ ledgerId })),
          t: () => navigate(ROUTES.transactions({ ledgerId })),
          a: () => navigate(ROUTES.assets({ ledgerId })),
          s: () => navigate(ROUTES.statistics({ ledgerId })),
        }
      : {},
  })

  return (
    <div className="flex h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-toast focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        본문으로 건너뛰기
      </a>
      <SidebarDesktop
        collapsed={collapsed}
        hideToggle={narrow}
        onToggleCollapsed={toggle}
        ledgers={ledgers}
        current={current}
        onSwitchLedger={switchLedger}
      />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopbarDesktop ledgerId={ledgerId ?? null} onOpenShortcuts={() => setShortcutsOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto outline-hidden"
        >
          <div className="mx-auto w-full max-w-7xl px-6 py-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
      {shortcutsOpen ? (
        <Suspense fallback={null}>
          <ShortcutSheet open onOpenChange={setShortcutsOpen} groups={SHORTCUT_GROUPS} />
        </Suspense>
      ) : null}
    </div>
  )
}
