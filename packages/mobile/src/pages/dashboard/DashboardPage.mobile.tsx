import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Plus, Wallet } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { Fab } from '@vibe/ui-mobile/Fab'
import { ROUTES } from '@vibe/core/config/routes'
import type { TransactionsRouteState } from '@vibe/core/config/transactionsRouteState'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useHomeSummary } from '@vibe/core/features/home-summary/model/useHomeSummary'
import { useNetWorthSummary } from '@vibe/core/features/home-summary/model/useNetWorthSummary'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useTransactionSheet } from '../../features/transaction-create/model/useTransactionSheet'
import { useTransactionDetail } from '../../features/transaction-detail/model/useTransactionDetail'
import { MonthSwitcher } from '../../widgets/dashboard-home/ui/mobile/MonthSwitcher'
import { NetWorthLine } from '../../widgets/dashboard-home/ui/mobile/NetWorthLine'
import { RecentTransactions } from '../../widgets/dashboard-home/ui/mobile/RecentTransactions'
import { SummaryCard } from '../../widgets/dashboard-home/ui/mobile/SummaryCard'
import { TopCategories } from '../../widgets/dashboard-home/ui/mobile/TopCategories'

function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

function currentMonthKey(): string {
  const now = new Date()
  return toMonthKey(now.getFullYear(), now.getMonth() + 1)
}

/**
 * 모바일 홈: 이번 달 얼마 썼나에 답하는 한 화면.
 * 요약 카드 → 최근 거래 3건 → 많이 쓴 곳 3개 → 순자산 한 줄. 거래 추가는 FAB(owner·editor)이 시트로 연다.
 */
export function DashboardPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const { canEdit } = useLedgerPermission(ledgerId)
  const openCreate = useTransactionSheet((state) => state.openCreate)
  const openDetail = useTransactionDetail((state) => state.openDetail)
  const hasLedger = useLedgerStore((state) =>
    ledgerId ? state.ledgers.some((l) => l.id === ledgerId) : false
  )
  const members = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.members : undefined
  )
  // 이름을 모르면 "멤버"(useLedgerMemberName과 같은 규칙. 그 훅은 시트와 공유 청크가 되어 초기 JS가 늘어 쓰지 않는다)
  const nameOf = (userId: string) =>
    members?.find((m) => m.userId === userId)?.name?.trim() || '멤버'

  const thisMonth = currentMonthKey()
  const [month, setMonth] = useState(thisMonth)
  const [year, monthNum] = month.split('-').map(Number)

  const summary = useHomeSummary(ledgerId, month)
  const netWorth = useNetWorthSummary(ledgerId)

  if (!ledgerId) return <Navigate to={ROUTES.ledgers()} replace />
  if (!hasLedger) return null

  const shiftMonth = (delta: number) => {
    const next = new Date(year, monthNum - 1 + delta, 1)
    setMonth(toMonthKey(next.getFullYear(), next.getMonth() + 1))
  }

  // 탭 이동과 같이 기록을 쌓지 않는다(뒤로가기는 앱을 나간다). state에는 월과 카테고리 이름만 담는다
  const goToTransactions = (category?: string) => {
    const state: TransactionsRouteState = category ? { month, category } : { month }
    navigate(ROUTES.transactions({ ledgerId }), { replace: true, state })
  }

  // 다른 달을 보다가 저장하면 저장한 거래의 달로 이동한다(PC와 같음)
  const goToSavedMonth = (savedDate: Date) =>
    setMonth(toMonthKey(savedDate.getFullYear(), savedDate.getMonth() + 1))

  const loading = summary.status === 'loading'
  const showEmpty = summary.status === 'ready' && summary.count === 0
  const isThisMonth = month === thisMonth
  // FAB에 마지막 항목이 가려지지 않게 하단 여백 72px 이상(pb-fab-clearance)
  return (
    <div className="-mt-3 pb-fab-clearance">
      <MonthSwitcher
        year={year}
        month={monthNum}
        onPrev={() => shiftMonth(-1)}
        onNext={() => shiftMonth(1)}
        nextDisabled={isThisMonth}
      />
      <SummaryCard month={monthNum} summary={summary} />

      {showEmpty ? (
        <EmptyState
          icon={<Wallet className="h-8 w-8" aria-hidden="true" />}
          title={isThisMonth ? '첫 거래를 기록해 보세요' : '이 달에는 기록이 없어요'}
          description={canEdit ? '금액만 누르고 카테고리를 고르면 끝나요.' : undefined}
          action={
            canEdit ? (
              <Button onClick={() => openCreate(ledgerId, undefined, { onSaved: goToSavedMonth })}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                거래 추가
              </Button>
            ) : undefined
          }
        />
      ) : summary.status === 'error' ? null : (
        <>
          <RecentTransactions
            loading={loading}
            transactions={summary.recent}
            nameOf={nameOf}
            onOpen={(tx) => openDetail(ledgerId, tx, { onSaved: goToSavedMonth })}
            onSeeAll={() => goToTransactions()}
          />
          <TopCategories
            loading={loading}
            categories={summary.topCategories}
            onSelect={(category) => goToTransactions(category)}
          />
        </>
      )}

      <NetWorthLine
        summary={netWorth}
        onOpen={() => navigate(ROUTES.assets({ ledgerId }), { replace: true })}
      />

      {canEdit ? (
        <Fab
          label="거래 추가"
          onClick={() => openCreate(ledgerId, undefined, { onSaved: goToSavedMonth })}
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
        </Fab>
      ) : null}
    </div>
  )
}
