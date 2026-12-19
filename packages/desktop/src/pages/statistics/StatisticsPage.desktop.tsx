import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Info, Plus } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { ROUTES } from '@vibe/core/config/routes'
import type { TransactionsRouteState } from '@vibe/core/config/transactionsRouteState'
import { unreadableAmountNotice } from '@vibe/core/lib/utils'
import type { Transaction } from '@vibe/core/types'
import { openTransactionDrawer } from '../../features/transaction-create/model/transactionDrawerStore'
import { openTransactionDetail } from '../../features/transaction-detail/model/transactionDetailStore'
import {
  expenseByWeekday,
  indicatorsOf,
  monthKeyOf,
  shiftMonthKey,
  topTransactions,
} from '../../widgets/statistics/lib/statistics'
import { useStatisticsMonths } from '../../widgets/statistics/model/useStatisticsMonths'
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
  const key = monthKeyOf(date)
  return key > thisMonth ? thisMonth : key
}

export function StatisticsPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const navigate = useNavigate()
  const { canEdit } = useLedgerPermission(ledgerId)
  const [now] = useState(() => new Date())
  const thisMonth = monthKeyOf(now)
  // 월 이동은 홈처럼 이번 달까지(이전 달은 제한 없음)
  const [month, setMonth] = useState(thisMonth)
  const [tab, setTab] = useState<AnalysisTab>('expense')
  const data = useStatisticsMonths(ledgerId, month)

  const [yearNum, monthNum] = month.split('-').map(Number)
  const isCurrentMonth = month === thisMonth

  const loading = data.status === 'loading'
  const failed = data.status === 'error'
  const ready = data.status === 'ready'
  const empty = ready && data.totals.count === 0

  const topType = tab === 'income' ? 'income' : 'expense'
  const top = useMemo(
    () => topTransactions(data.transactions, topType, 5),
    [data.transactions, topType]
  )
  const weekday = useMemo(() => expenseByWeekday(data.transactions), [data.transactions])
  const indicators = useMemo(() => indicatorsOf(data.transactions), [data.transactions])

  if (!ledgerId) return <Navigate to={ROUTES.ledgers()} replace />

  const unreadableNotice = ready ? unreadableAmountNotice(data.totals.unreadableCount) : null
  const trendNotice =
    data.trendStatus === 'ready' ? unreadableAmountNotice(data.trendOnlyUnreadable) : null

  // 라우터 state에는 카테고리 이름과 월만 담는다(금액·내역 등 복호화한 값은 넣지 않는다)
  const openCategory = (category: string) =>
    navigate(ROUTES.transactions({ ledgerId }), {
      state: { category, month } satisfies TransactionsRouteState,
    })
  const openDetail = (transaction: Transaction) =>
    openTransactionDetail({
      ledgerId,
      transaction,
      onSaved: (date) => setMonth(clampMonth(date, thisMonth)),
    })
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
          <Button size="sm" variant="outline" onClick={data.retry}>
            다시 시도
          </Button>
        </div>
      ) : null}

      {unreadableNotice ? (
        <p role="status" className="flex items-center gap-2 text-caption text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {unreadableNotice}
        </p>
      ) : null}

      <SummaryCards
        totals={ready ? data.totals : null}
        prevTotals={data.prevTotals}
        month={month}
        now={now}
      />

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
            points={data.trendStatus === 'ready' && !loading ? data.trend : null}
            failed={data.trendStatus === 'error'}
            onRetry={data.retry}
            notice={trendNotice}
          />

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            <CategoryCard
              transactions={ready ? data.transactions : null}
              tab={tab}
              onTabChange={setTab}
              onSelectCategory={openCategory}
            />
            <TopTransactionsCard
              type={topType}
              transactions={ready ? top : null}
              onOpen={openDetail}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <WeekdayCard rows={ready ? weekday : null} />
            <IndicatorsCard indicators={ready ? indicators : null} />
          </div>
        </>
      )}
    </div>
  )
}
