import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Info, Plus } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { ROUTES } from '@vibe/core/config/routes'
import type { TransactionsRouteState } from '@vibe/core/config/transactionsRouteState'
import { useStatistics } from '@vibe/core/features/statistics/model/useStatistics'
import {
  shiftMonthKey,
  toMonthKey,
  type TopTransaction,
} from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { openTransactionDrawer } from '../../features/transaction-create/model/transactionDrawerStore'
import { openTransactionDetail } from '../../features/transaction-detail/model/transactionDetailStore'
import { CategoryCard, type AnalysisTab } from '../../widgets/statistics/ui/desktop/CategoryCard'
import {
  IndicatorsCard,
  TopTransactionsCard,
  WeekdayCard,
} from '../../widgets/statistics/ui/desktop/ListCards'
import { SummaryCards } from '../../widgets/statistics/ui/desktop/SummaryCards'
import { TrendCard } from '../../widgets/statistics/ui/desktop/TrendCard'

/** 저장한 거래의 달로 옮기되 이번 달을 넘지 않는다 */
function clampMonth(date: Date, thisMonth: string): string {
  const key = toMonthKey(date.getFullYear(), date.getMonth() + 1)
  return key > thisMonth ? thisMonth : key
}

export function StatisticsPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const { canEdit } = useLedgerPermission(ledgerId)
  const [now] = useState(() => new Date())
  const thisMonth = toMonthKey(now.getFullYear(), now.getMonth() + 1)
  // 월 이동은 홈처럼 이번 달까지(이전 달은 제한 없음)
  const [month, setMonth] = useState(thisMonth)
  const [tab, setTab] = useState<AnalysisTab>('expense')
  const stats = useStatistics(ledgerId, month)
  const { data } = stats

  const [yearNum, monthNum] = month.split('-').map(Number)
  const isCurrentMonth = month === thisMonth

  const failed = stats.status === 'error'
  const ready = stats.status === 'ready' && data !== null
  const empty = ready && data.totals.count === 0
  const topType = tab === 'income' ? 'income' : 'expense'

  if (!ledgerId) return <Navigate to={ROUTES.ledgers()} replace />

  // 라우터 state에는 카테고리 이름과 월만 담는다(금액·내역 등 복호화한 값은 넣지 않는다)
  const openCategory = (category: string) =>
    navigate(ROUTES.transactions({ ledgerId }), {
      state: { category, month } satisfies TransactionsRouteState,
    })
  // Top 5는 요약만 들고 있으므로 상세 드로어에는 스토어의 실제 거래를 찾아 넘긴다
  const openDetail = (top: TopTransaction) => {
    const transaction = useTransactionStore
      .getState()
      .transactions[ledgerId]?.find((tx) => tx.id === top.id)
    if (!transaction) return
    openTransactionDetail({
      ledgerId,
      transaction,
      onSaved: (date) => setMonth(clampMonth(date, thisMonth)),
    })
  }
  const openAdd = () =>
    openTransactionDrawer({
      ledgerId,
      onSaved: (date) => setMonth(clampMonth(date, thisMonth)),
    })

  return (
    <div className="space-y-4">
      <div className="flex flex-row items-center gap-3">
        <h1 className="text-2xl font-bold">통계</h1>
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
            disabled={month >= thisMonth}
            onClick={() => setMonth((m) => shiftMonthKey(m, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {failed ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3"
        >
          <span className="text-body-d">이 달 거래를 불러오지 못했어요</span>
          <Button size="sm" variant="outline" onClick={stats.retry}>
            다시 시도
          </Button>
        </div>
      ) : null}

      {ready && data.unreadableNotice ? (
        <p role="status" className="flex items-center gap-2 text-caption text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {data.unreadableNotice}
        </p>
      ) : null}

      <SummaryCards data={ready ? data : null} />

      {empty ? (
        <section
          aria-label="거래 없음"
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-xl border bg-card text-center"
        >
          <p className="text-body-m font-medium">
            {isCurrentMonth ? '이번 달' : '이 달'} 통계를 낼 거래가 없어요
          </p>
          {canEdit ? (
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              거래 추가
            </Button>
          ) : null}
        </section>
      ) : failed ? null : (
        <>
          <TrendCard
            points={ready && stats.trendStatus === 'ready' ? data.trend : null}
            failed={stats.trendStatus === 'error'}
            onRetry={stats.retry}
            notice={stats.trendStatus === 'ready' && data ? data.trendUnreadableNotice : null}
          />

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            <CategoryCard
              data={ready ? data : null}
              tab={tab}
              onTabChange={setTab}
              onSelectCategory={openCategory}
            />
            <TopTransactionsCard
              type={topType}
              transactions={
                ready ? (topType === 'income' ? data.topIncomes : data.topExpenses) : null
              }
              onOpen={openDetail}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <WeekdayCard rows={ready ? data.weekdays : null} />
            <IndicatorsCard metrics={ready ? data.metrics : null} />
          </div>
        </>
      )}
    </div>
  )
}
