import { lazy, Suspense, useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { ToastHost } from '@vibe/ui-desktop/toast'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { ROUTES } from '@vibe/core/config/routes'
import { SidebarDesktop } from '../../sidebar/ui/SidebarDesktop'
import { TopbarDesktop } from '../../topbar/ui/TopbarDesktop'
import { useSidebarCollapsed } from '../../model/useSidebarCollapsed'
import { useCurrentLedger } from '../../model/useCurrentLedger'
import { useGlobalShortcuts } from '../../model/useGlobalShortcuts'
import { TransactionDrawerHost } from '../../../../features/transaction-create/ui/desktop/TransactionDrawerHost'
import { TOPBAR_SEARCH_INPUT_ID } from '../../../../features/transaction-search/model/searchQueryStore'
import { TransactionDetailHost } from '../../../../features/transaction-detail/ui/desktop/TransactionDetailHost'
import { useTransactionDetailStore } from '../../../../features/transaction-detail/model/transactionDetailStore'
import {
  openTransactionDrawer,
  useTransactionDrawerStore,
} from '../../../../features/transaction-create/model/transactionDrawerStore'

// 도움말 시트는 처음 열 때 내려받는다
const ShortcutHelp = lazy(() => import('./ShortcutHelp'))

/** PC 셸 틀: 사이드바 + 상단 바 + 본문. 본문만 스크롤하고 사이드바·상단 바는 고정한다 */
export function LayoutDesktop() {
  const navigate = useNavigate()
  const { collapsed, narrow, toggle } = useSidebarCollapsed()
  const { ledgers, current, switchLedger } = useCurrentLedger()
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  const ledgerId = current?.id
  const { canEdit } = useLedgerPermission(ledgerId)

  // 로그아웃 등으로 셸이 내려가면 열려 있던 입력 요청도 지운다(다음 로그인에 되살아나지 않게)
  const closeDrawer = useTransactionDrawerStore((s) => s.close)
  const closeDetail = useTransactionDetailStore((s) => s.close)
  useEffect(() => closeDrawer, [closeDrawer])
  useEffect(() => closeDetail, [closeDetail])

  useGlobalShortcuts({
    onHelp: () => setShortcutsOpen(true),
    onNewTransaction: ledgerId && canEdit ? () => openTransactionDrawer({ ledgerId }) : undefined,
    // 상단 바 검색 입력으로 포커스를 옮긴다(화면 이동은 Enter를 눌렀을 때)
    onSearch: () => {
      const input = document.getElementById(TOPBAR_SEARCH_INPUT_ID)
      if (input instanceof HTMLInputElement) {
        input.focus()
        input.select()
      }
    },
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
          <ShortcutHelp onOpenChange={setShortcutsOpen} canEdit={canEdit} />
        </Suspense>
      ) : null}
      <TransactionDetailHost />
      <TransactionDrawerHost />
      <ToastHost />
    </div>
  )
}
