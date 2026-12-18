import { lazy, Suspense, useEffect, useState } from 'react'
import { Outlet, useMatches, useNavigate } from 'react-router-dom'
import { BarChart3, Home, ReceiptText, Search, Wallet } from 'lucide-react'
import { AppBar } from '@vibe/ui-mobile/AppBar'
import { Avatar } from '@vibe/ui-mobile/Avatar'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { TabBar, type TabBarItem } from '@vibe/ui-mobile/TabBar'
import { ToastHost } from '@vibe/ui-mobile/ToastHost'
import { ViewerBanner } from '@vibe/ui-mobile/ViewerBanner'
import { ROUTES } from '@vibe/core/config/routes'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useInvitationStore } from '@vibe/core/entities/invitation/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { usePrefetchLedgerCategories } from '@vibe/core/hooks/usePrefetchLedgerCategories'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useAssetSheet } from '../../../../features/asset-create/model/useAssetSheet'
import { useTransactionSheet } from '../../../../features/transaction-create/model/useTransactionSheet'
import { useTransactionDetail } from '../../../../features/transaction-detail/model/useTransactionDetail'
import { NOT_FOUND_META, type ShellHandle, type TabKey } from '../../../../config/routeMeta'
import { useCurrentLedger } from '../model/useCurrentLedger'
import { useGoBack } from '../model/useGoBack'

// 시트·확인 시트는 눌렀을 때만 필요하므로 초기 로드에서 뺀다
const LedgerSwitcher = lazy(() =>
  import('@vibe/ui-mobile/LedgerSwitcher').then((m) => ({ default: m.LedgerSwitcher }))
)
const LogoutAction = lazy(() => import('./LogoutAction').then((m) => ({ default: m.LogoutAction })))
// 거래 입력 시트도 처음 열릴 때만 내려받는다
const TransactionSheetHost = lazy(() =>
  import('../../../../features/transaction-create/ui/mobile/TransactionSheetHost').then((m) => ({
    default: m.TransactionSheetHost,
  }))
)
// 자산 입력 시트도 처음 열릴 때만 내려받는다
const AssetSheetHost = lazy(() =>
  import('../../../../features/asset-create/ui/mobile/AssetSheetHost').then((m) => ({
    default: m.AssetSheetHost,
  }))
)
// 거래 상세·삭제 확인 시트도 처음 열릴 때만 내려받는다
const TransactionDetailHost = lazy(() =>
  import('../../../../features/transaction-detail/ui/mobile/TransactionDetailHost').then((m) => ({
    default: m.TransactionDetailHost,
  }))
)

const ROLE_LABEL = { owner: '소유자', editor: '편집', viewer: '보기 전용' } as const

const TABS: Array<{ key: TabKey; label: string; icon: typeof Home }> = [
  { key: 'home', label: '홈', icon: Home },
  { key: 'history', label: '내역', icon: ReceiptText },
  { key: 'statistics', label: '통계', icon: BarChart3 },
  { key: 'assets', label: '자산', icon: Wallet },
]

function tabPath(tab: TabKey, ledgerId: string) {
  switch (tab) {
    case 'home':
      return ROUTES.dashboard({ ledgerId })
    case 'history':
      return ROUTES.transactions({ ledgerId })
    case 'statistics':
      return ROUTES.statistics({ ledgerId })
    case 'assets':
      return ROUTES.assets({ ledgerId })
  }
}

/**
 * 모바일 셸 레이아웃: 앱 바 + 본문 + 하단 탭 바 + 가계부 전환 시트 + 토스트.
 * 탭 루트는 가계부 이름(전환)과 프로필 아바타(설정 진입), 쌓이는 화면은 뒤로 화살표를 보인다.
 */
export function LayoutMobile() {
  const navigate = useNavigate()
  const matches = useMatches()
  const handle = (matches[matches.length - 1]?.handle as ShellHandle | undefined) ?? NOT_FOUND_META

  const user = useAuthStore((state) => state.user)
  const fetchLedgers = useLedgerStore((state) => state.fetchLedgers)
  const pendingCount = useInvitationStore((state) => state.pendingCount)
  const fetchPendingCount = useInvitationStore((state) => state.fetchPendingCount)
  const { currentLedgerId, ledgers } = useCurrentLedger()
  const { role } = useLedgerPermission(currentLedgerId ?? undefined)
  const goBack = useGoBack(currentLedgerId)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  // 처음 열 때 청크를 내려받고, 이후에는 닫아도 마운트해 둔다
  const [switcherMounted, setSwitcherMounted] = useState(false)
  // 거래 입력 시트: 처음 요청이 오면 청크를 내려받고, 이후에는 마운트해 둔다
  const sheetMounted = useTransactionSheet((state) => state.opened)
  const detailMounted = useTransactionDetail((state) => state.opened)
  const assetSheetMounted = useAssetSheet((state) => state.opened)

  useEffect(() => {
    if (user?.uid) fetchLedgers(user.uid)
  }, [user?.uid, fetchLedgers])

  useEffect(() => {
    if (user?.email) fetchPendingCount(user.email)
  }, [user?.email, fetchPendingCount])

  // 가계부를 고르면 카테고리를 미리 불러온다(옛 사이드바가 하던 일, 조회 비용 최적화)
  usePrefetchLedgerCategories(currentLedgerId)

  const currentLedger = ledgers.find((ledger) => ledger.id === currentLedgerId)
  const showTabBar = (handle.kind !== 'stack' || !!handle.keepTabBar) && !!currentLedgerId
  const isRootBar = handle.kind !== 'stack'
  // 보기 전용 띠는 볼 수 있는 가계부 화면에서만(입력 화면은 권한 없음 안내가 대신한다), 셸에서 한 번만 보여 한 화면에 안내가 하나만 있게 한다
  const showViewerBanner = role === 'viewer' && handle.require === 'view'

  const tabItems: TabBarItem[] = TABS.map(({ key, label, icon: Icon }) => ({
    key,
    label,
    icon: <Icon className="h-5 w-5" aria-hidden="true" />,
  }))

  const handleSelectTab = (key: string) => {
    if (!currentLedgerId) return
    // 쌓이는 화면(자산 상세)에서 같은 탭을 누르면 그 탭의 루트(목록)로 돌아간다
    if (key === handle.tab && handle.kind !== 'stack') return
    // 탭 이동은 기록을 쌓지 않는다. 뒤로가기는 탭 사이를 오가지 않고 앱을 나간다
    navigate(tabPath(key as TabKey, currentLedgerId), { replace: true })
  }

  const handleSelectLedger = (ledgerId: string) => {
    setSwitcherOpen(false)
    localStorage.setItem('lastLedgerId', ledgerId)
    // 탭에서 바꾸면 같은 탭에 머문다
    navigate(tabPath(handle.tab ?? 'home', ledgerId), { replace: true })
  }

  const rootActions = (
    <>
      {handle.routeKey === 'transactions' && currentLedgerId ? (
        <IconButton
          label="거래 검색"
          onClick={() => navigate(`${ROUTES.search()}?ledgerId=${currentLedgerId}`)}
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      ) : null}
      <IconButton
        label={pendingCount > 0 ? `설정, 받은 초대 ${pendingCount}건` : '설정'}
        onClick={() => navigate(ROUTES.settings())}
      >
        <Avatar name={user?.displayName ?? user?.email} photoURL={user?.photoURL} />
        {pendingCount > 0 ? (
          <span className="absolute top-1.5 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-expense px-1 text-[10px] font-bold text-white dark:text-background">
            {pendingCount > 9 ? '9+' : pendingCount}
          </span>
        ) : null}
      </IconButton>
    </>
  )

  return (
    <div
      className={
        showTabBar
          ? 'flex min-h-dvh flex-col bg-background pb-tabbar'
          : 'flex min-h-dvh flex-col bg-background'
      }
    >
      {handle.customBar ? null : isRootBar ? (
        <AppBar
          variant="root"
          title={handle.kind === 'tab' ? (currentLedger?.name ?? '한지갑') : handle.title}
          onTitleClick={
            handle.kind === 'tab' && ledgers.length > 0
              ? () => {
                  setSwitcherMounted(true)
                  setSwitcherOpen(true)
                }
              : undefined
          }
          actions={rootActions}
        />
      ) : (
        <AppBar
          variant="stack"
          title={handle.title}
          onBack={goBack}
          actions={
            handle.routeKey === 'settings' ? (
              <Suspense fallback={null}>
                <LogoutAction />
              </Suspense>
            ) : undefined
          }
        />
      )}
      {showViewerBanner ? <ViewerBanner /> : null}

      <main className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col px-4 py-6">
          <Outlet />
        </div>
      </main>

      {showTabBar ? (
        <TabBar items={tabItems} activeKey={handle.tab} onSelect={handleSelectTab} />
      ) : null}

      {switcherMounted ? (
        <Suspense fallback={null}>
          <LedgerSwitcher
            open={switcherOpen}
            onClose={() => setSwitcherOpen(false)}
            ledgers={ledgers.map((ledger) => ({
              id: ledger.id,
              name: ledger.name,
              roleLabel:
                ROLE_LABEL[ledger.members.find((m) => m.userId === user?.uid)?.role ?? 'viewer'],
            }))}
            currentId={currentLedgerId}
            onSelect={handleSelectLedger}
            onCreate={() => {
              setSwitcherOpen(false)
              navigate(ROUTES.ledgerNew())
            }}
            onManage={() => {
              setSwitcherOpen(false)
              navigate(ROUTES.ledgers())
            }}
          />
        </Suspense>
      ) : null}
      {sheetMounted ? (
        <Suspense fallback={null}>
          <TransactionSheetHost />
        </Suspense>
      ) : null}
      {detailMounted ? (
        <Suspense fallback={null}>
          <TransactionDetailHost />
        </Suspense>
      ) : null}
      {assetSheetMounted ? (
        <Suspense fallback={null}>
          <AssetSheetHost />
        </Suspense>
      ) : null}
      <ToastHost />
    </div>
  )
}
