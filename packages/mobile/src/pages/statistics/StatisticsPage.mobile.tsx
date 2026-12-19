import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { BarChart3, Plus } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { ROUTES } from '@vibe/core/config/routes'
import type { TransactionsRouteState } from '@vibe/core/config/transactionsRouteState'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { shiftMonthKey, toMonthKey } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { useStatistics } from '@vibe/core/features/statistics/model/useStatistics'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useTransactionSheet } from '../../features/transaction-create/model/useTransactionSheet'
import { MonthSwitcher } from '../../widgets/dashboard-home/ui/mobile/MonthSwitcher'
import { CategoryCard } from '../../widgets/statistics/ui/mobile/CategoryCard'
import { MoreSection } from '../../widgets/statistics/ui/mobile/MoreSection'
import { StatisticsSummary } from '../../widgets/statistics/ui/mobile/StatisticsSummary'
import { TrendCard } from '../../widgets/statistics/ui/mobile/TrendCard'

function currentMonthKey(): string {
  const now = new Date()
  return toMonthKey(now.getFullYear(), now.getMonth() + 1)
}

/** 로딩: 요약·추세·분석 카드와 같은 높이라 데이터가 와도 아래가 밀리지 않는다 */
function StatisticsSkeleton() {
  return (
    <div role="status" aria-label="불러오는 중" className="motion-safe:animate-pulse">
      <div className="h-[172px] rounded-2xl bg-muted" />
      <div className="mt-4 h-[246px] rounded-2xl bg-muted" />
      <div className="mt-4 h-[420px] rounded-2xl bg-muted" />
      <div className="mt-4 h-12 rounded-xl bg-muted" />
    </div>
  )
}

/**
 * 모바일 통계: 요약 → 최근 6개월 추세 → 카테고리 분석(지출/수입/결제수단) 세 블록이 먼저 보이고,
 * 요일·지표·Top 5는 "더 보기"에 접혀 있다. 지출 카테고리를 누르면 그 달·카테고리 내역이 열린다.
 * 월은 이번 달까지만 이동한다(홈과 같음). 광고는 없다(CEO 결정).
 */
export function StatisticsPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const { canEdit } = useLedgerPermission(ledgerId)
  const openCreate = useTransactionSheet((state) => state.openCreate)
  const hasLedger = useLedgerStore((state) =>
    ledgerId ? state.ledgers.some((l) => l.id === ledgerId) : false
  )

  const thisMonth = currentMonthKey()
  const [month, setMonth] = useState(thisMonth)
  const [year, monthNum] = month.split('-').map(Number)

  const { status, trendStatus, data, retry } = useStatistics(ledgerId, month)

  if (!ledgerId) return <Navigate to={ROUTES.ledgers()} replace />
  if (!hasLedger) return null

  // 탭 이동과 같이 기록을 쌓지 않는다(뒤로가기는 앱을 나간다). state에는 월과 카테고리 이름만 담는다
  const goToTransactions = (category: string) => {
    const state: TransactionsRouteState = { month, category }
    navigate(ROUTES.transactions({ ledgerId }), { replace: true, state })
  }

  const isThisMonth = month === thisMonth
  const goToSavedMonth = (savedDate: Date) =>
    setMonth(toMonthKey(savedDate.getFullYear(), savedDate.getMonth() + 1))
  const showEmpty = status === 'ready' && data !== null && data.totals.count === 0

  return (
    <div className="-mt-3 pb-4">
      <MonthSwitcher
        year={year}
        month={monthNum}
        onPrev={() => setMonth(shiftMonthKey(month, -1))}
        onNext={() => setMonth(shiftMonthKey(month, 1))}
        nextDisabled={isThisMonth}
      />

      {status === 'loading' ? <StatisticsSkeleton /> : null}

      {status === 'error' ? (
        <div className="rounded-2xl border bg-card">
          <ErrorState
            title="통계를 불러오지 못했어요"
            description="월을 바꾸거나 다시 시도해 주세요."
            onRetry={retry}
          />
        </div>
      ) : null}

      {showEmpty ? (
        <EmptyState
          icon={<BarChart3 className="h-8 w-8" aria-hidden="true" />}
          title={
            isThisMonth ? '이번 달 통계를 낼 거래가 없어요' : '이 달에는 통계를 낼 거래가 없어요'
          }
          description={
            canEdit ? '거래를 몇 건 기록하면 여기에 모아서 보여 드려요.' : '기록된 거래가 없어요.'
          }
          action={
            canEdit ? (
              <Button onClick={() => openCreate(ledgerId, undefined, { onSaved: goToSavedMonth })}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                거래 추가
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {status === 'ready' && data && !showEmpty ? (
        <>
          <StatisticsSummary
            month={monthNum}
            data={data}
            comparisonPending={trendStatus !== 'ready'}
          />
          <TrendCard
            status={trendStatus}
            trend={data.trend}
            description={data.trendDescription}
            unreadableNotice={trendStatus === 'ready' ? data.trendUnreadableNotice : null}
            onRetry={retry}
          />
          <CategoryCard data={data} onSelectExpenseCategory={goToTransactions} />
          <MoreSection data={data} />
        </>
      ) : null}
    </div>
  )
}
