import { useCallback, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Eye, Plus, Users } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { ROUTES } from '@vibe/core/config/routes'
import { useHomeSummary } from '@vibe/core/features/home-summary/model/useHomeSummary'
import { useNetWorthSummary } from '@vibe/core/features/home-summary/model/useNetWorthSummary'
import type { TransactionsRouteState } from '@vibe/core/config/transactionsRouteState'
import type { Transaction } from '@vibe/core/types'
import { openTransactionDrawer } from '../../features/transaction-create/model/transactionDrawerStore'
import { openTransactionDetail } from '../../features/transaction-detail/model/transactionDetailStore'
import { HomeSummaryCards } from '../../widgets/home-dashboard/ui/desktop/HomeSummaryCards'
import { TopCategoriesCard } from '../../widgets/home-dashboard/ui/desktop/TopCategoriesCard'
import { NetWorthCard } from '../../widgets/home-dashboard/ui/desktop/NetWorthCard'
import { RecentTransactionsCard } from '../../widgets/home-dashboard/ui/desktop/RecentTransactionsCard'

/** 'YYYY-MM' 키. delta개월 이동 */
function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}
function shiftMonthKey(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number)
  return monthKeyOf(new Date(year, month - 1 + delta, 1))
}

export function DashboardPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const currentLedger = useLedgerStore((s) =>
    ledgerId ? (s.ledgers.find((l) => l.id === ledgerId) ?? null) : null
  )
  const { canEdit, isViewer, isOwner } = useLedgerPermission(ledgerId)
  const nameOf = useLedgerMemberName(ledgerId)
  const thisMonth = monthKeyOf(new Date())
  const [month, setMonth] = useState(thisMonth)
  const summary = useHomeSummary(ledgerId, month)
  const netWorth = useNetWorthSummary(ledgerId)

  const isCurrentMonth = month === thisMonth
  const canGoNext = month < thisMonth
  const [yearNum, monthNum] = month.split('-').map(Number)

  // 거래 입력 드로어에서 저장하면 그 거래의 달로 이동해 방금 입력한 거래가 보이게 한다
  const handleSaved = useCallback((date: Date) => {
    setMonth(monthKeyOf(date))
  }, [])

  if (!ledgerId) {
    return <Navigate to={ROUTES.ledgers()} replace />
  }

  const loading = summary.status === 'loading'
  const failed = summary.status === 'error'
  const showInviteNotice = isOwner && (currentLedger?.members.length ?? 0) <= 1

  const openAdd = () => openTransactionDrawer({ ledgerId, onSaved: handleSaved })
  // 행을 누르면 상세 드로어(내역 화면과 같다). 수정·복사·삭제는 상세 안에서 한다
  const openDetail = (transaction: Transaction) =>
    openTransactionDetail({ ledgerId, transaction, onSaved: handleSaved })
  // 라우터 state에는 카테고리 이름과 월만 담는다(금액·내역 등 복호화한 값은 넣지 않는다)
  const openCategory = (category: string) =>
    navigate(ROUTES.transactions({ ledgerId }), {
      state: { category, month } satisfies TransactionsRouteState,
    })

  return (
    <div className="space-y-6">
      <div className="flex flex-row items-center gap-3">
        <h1 className="text-2xl font-bold">대시보드</h1>
        <div className="ml-2 flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="이전 달"
            onClick={() => setMonth((m) => shiftMonthKey(m, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <b className="min-w-[7.5rem] text-center text-body-m tabular-nums" aria-live="polite">
            {yearNum}년 {monthNum}월
          </b>
          <Button
            variant="ghost"
            size="icon"
            aria-label="다음 달"
            disabled={!canGoNext}
            onClick={() => setMonth((m) => shiftMonthKey(m, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <span className="flex-1" />
        {canEdit ? (
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            거래 추가
            <Kbd className="border-white/40 bg-transparent text-primary-foreground">N</Kbd>
          </Button>
        ) : null}
      </div>

      {/* 안내는 한 화면에 하나만: 보기 전용 안내가 우선, 초대 안내는 가계부 주인에게만 */}
      {isViewer ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-warning-soft px-4 py-3 text-label font-medium text-warning"
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          보기 전용 가계부예요. 거래를 추가하거나 고칠 수 없어요.
        </div>
      ) : showInviteNotice ? (
        <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
          <Users className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="text-body-d font-medium">함께 쓸 사람을 초대해 보세요</div>
            <div className="text-caption text-muted-foreground">
              멤버 화면에서 이메일로 초대할 수 있어요.
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(ROUTES.members({ ledgerId }))}
          >
            멤버 초대
          </Button>
        </div>
      ) : null}

      {failed ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3"
        >
          <span className="text-body-d">이 달 거래를 불러오지 못했어요</span>
          <Button size="sm" variant="outline" onClick={summary.retry}>
            다시 시도
          </Button>
        </div>
      ) : null}

      <HomeSummaryCards summary={loading || failed ? null : summary} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TopCategoriesCard
          categories={loading ? null : summary.topCategories}
          failed={failed}
          onSelect={openCategory}
          onOpenStatistics={() => navigate(ROUTES.statistics({ ledgerId }))}
        />
        <NetWorthCard
          netWorth={netWorth}
          canEdit={canEdit}
          onOpenAssets={() => navigate(ROUTES.assets({ ledgerId }))}
        />
      </div>

      <RecentTransactionsCard
        transactions={loading ? null : summary.recent}
        failed={failed}
        isCurrentMonth={isCurrentMonth}
        canEdit={canEdit}
        nameOf={nameOf}
        onOpenAll={() => navigate(ROUTES.transactions({ ledgerId }))}
        onAdd={openAdd}
        onOpen={openDetail}
      />
    </div>
  )
}
