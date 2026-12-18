import { useCallback, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { addMonths, format, isSameDay, isSameMonth, startOfMonth, subMonths } from 'date-fns'
import { ko } from 'date-fns/locale'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Plus,
  Upload,
  X,
} from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ChoiceChip } from '@vibe/ui-desktop/choice-chip'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { Select } from '@vibe/ui-desktop/select'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { showToast } from '@vibe/ui-desktop/toast'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import {
  monthKeyToDate,
  parseTransactionsRouteState,
} from '@vibe/core/config/transactionsRouteState'
import type { Transaction } from '@vibe/core/types'
import { formatWon } from '../../shared/formatWon'
import { WIDE_QUERY, useMediaQuery } from '../../shared/useMediaQuery'
import {
  EMPTY_TRANSACTION_FILTER,
  filterTransactions,
  sumTransactions,
  type TransactionFilter,
} from '@vibe/core/features/transaction-search/lib/filterTransactions'
import { monthKeyOf } from '@vibe/core/features/transaction-search/lib/searchPeriod'
import {
  summarizeByDay,
  transactionsOnDay,
} from '@vibe/core/features/transaction-history/lib/dayGroups'
import { useLedgerMonth } from '@vibe/core/features/transaction-history/model/useLedgerMonth'
import {
  openTransactionDrawer,
  type TransactionDrawerRequest,
} from '../../features/transaction-create/model/transactionDrawerStore'
import { openTransactionDetail } from '../../features/transaction-detail/model/transactionDetailStore'
import { invalidateSearchMonthCache } from '@vibe/core/features/transaction-search/model/useTransactionSearch'
import { ImportTransactionModalDesktop as ImportTransactionModal } from '../../features/transaction-import/ui/desktop/ImportTransactionModalDesktop'
import { ExportTransactionModalDesktop as ExportTransactionModal } from '../../features/transaction-export/ui/desktop/ExportTransactionModalDesktop'
import { CalendarViewDesktop as CalendarView } from '../../widgets/transaction-calendar/ui/CalendarView.desktop'
import {
  TransactionTable,
  TransactionTableSkeleton,
} from '../../widgets/transaction-table/ui/TransactionTable.desktop'

/** 이번 달이면 오늘을, 다른 달이면 날짜를 고르지 않은 상태(월 전체)로 연다 */
function defaultSelectedDate(month: Date): Date | null {
  return isSameMonth(month, new Date()) ? new Date() : null
}

const TYPE_OPTIONS: { value: TransactionFilter['type']; label: string }[] = [
  { value: 'all', label: '전체 유형' },
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
]

function TotalsText({
  income,
  expense,
  count,
}: {
  income: number
  expense: number
  count: number
}) {
  return (
    <span className="text-label font-normal text-muted-foreground tabular-nums">
      {income > 0 ? `수입 ${formatWon(income)} · ` : ''}지출 {formatWon(expense)} · {count}건
    </span>
  )
}

export function TransactionsPageDesktop() {
  const { ledgerId } = useParams()
  // 가계부를 바꾸면 필터·선택 상태를 새로 시작한다
  return ledgerId ? <TransactionsContent key={ledgerId} ledgerId={ledgerId} /> : null
}

function TransactionsContent({ ledgerId }: { ledgerId: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  // 홈의 "많이 쓴 곳"에서 넘어오면 그 달과 지출 카테고리로 연다(라우터 state에는 이름·월만 있다)
  const [routeFilter] = useState(() => parseTransactionsRouteState(location.state))
  const [month, setMonth] = useState(() =>
    startOfMonth(monthKeyToDate(routeFilter.month) ?? new Date())
  )
  const [selectedDate, setSelectedDate] = useState<Date | null>(() =>
    defaultSelectedDate(monthKeyToDate(routeFilter.month) ?? new Date())
  )
  const [calendarOpen, setCalendarOpen] = useState(true)
  const [filter, setFilter] = useState<TransactionFilter>(() =>
    routeFilter.category
      ? { ...EMPTY_TRANSACTION_FILTER, type: 'expense', category1: routeFilter.category }
      : EMPTY_TRANSACTION_FILTER
  )
  const [importOpen, setImportOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState(false)

  const wide = useMediaQuery(WIDE_QUERY)
  const { canEdit, isViewer } = useLedgerPermission(ledgerId)
  const nameOf = useLedgerMemberName(ledgerId)
  const members = useLedgerStore((state) => state.ledgers.find((l) => l.id === ledgerId)?.members)
  const deleteTransaction = useTransactionStore((state) => state.deleteTransaction)

  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  // 선택한 달 한 개만 조회한다. 달을 바꿀 때만 읽고 5분 안에 다시 열면 캐시를 쓴다(홈과 같은 core 캐시)
  const {
    transactions: monthTransactions,
    status,
    retry,
  } = useLedgerMonth(ledgerId, monthKeyOf(month))
  const filtered = useMemo(
    () => filterTransactions(monthTransactions, filter),
    [monthTransactions, filter]
  )
  const dayTotals = useMemo(() => summarizeByDay(filtered), [filtered])

  const showAuthor = (members?.length ?? 0) > 1
  const dayMode = calendarOpen && selectedDate !== null
  const tableList = useMemo(
    () => (dayMode && selectedDate ? transactionsOnDay(filtered, selectedDate) : filtered),
    [dayMode, selectedDate, filtered]
  )
  const listTotals = useMemo(() => sumTransactions(tableList), [tableList])

  const categoryOptions = useMemo(() => {
    const names = new Set<string>()
    for (const tx of monthTransactions) {
      if (filter.type === 'all' || tx.type === filter.type) names.add(tx.category1)
    }
    if (filter.category1) names.add(filter.category1)
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'ko'))
  }, [monthTransactions, filter.type, filter.category1])

  const hasFilter = filter.type !== 'all' || filter.category1 !== null || filter.createdBy !== null
  const loadingMonth = status === 'loading' && monthTransactions.length === 0
  const failedMonth = status === 'error' && monthTransactions.length === 0

  const clearRouteState = () => {
    // 새로고침·뒤로가기로 홈에서 넘어온 필터가 되살아나지 않게 state를 비운다
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }
  const changeFilter = (patch: Partial<TransactionFilter>) => {
    setFilter((prev) => ({ ...prev, ...patch }))
    clearRouteState()
  }
  const resetFilter = () => {
    setFilter(EMPTY_TRANSACTION_FILTER)
    clearRouteState()
  }

  const goToMonth = (next: Date) => {
    const first = startOfMonth(next)
    setMonth(first)
    setSelectedDate(defaultSelectedDate(first))
  }

  // 거래 입력 드로어에서 저장하면 그 거래의 날짜로 이동한다. 그 달의 거래는 저장할 때 이미 불러왔다
  const handleSaved = useCallback((savedDate: Date) => {
    setMonth(startOfMonth(savedDate))
    setSelectedDate(savedDate)
  }, [])
  const openDrawer = (request: Omit<TransactionDrawerRequest, 'ledgerId' | 'onSaved'>) =>
    openTransactionDrawer({ ledgerId, ...request, onSaved: handleSaved })
  const openDetail = (transaction: Transaction) =>
    openTransactionDetail({ ledgerId, transaction, onSaved: handleSaved })

  const addOnDate = (date: Date | null) => openDrawer({ date: date ?? new Date() })

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTransaction(deleteTarget.id)
      invalidateSearchMonthCache()
      setDeleteTarget(null)
      showToast('삭제했어요')
    } catch {
      setDeleteTarget(null)
      showToast('삭제하지 못했어요. 다시 시도해 주세요', { tone: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  const monthTitle = `${year}년 ${monthIndex + 1}월`
  const density = !calendarOpen && wide ? 'full' : 'compact'
  const monthTotals = sumTransactions(filtered)

  let listHeading = `${monthIndex + 1}월 전체`
  if (dayMode && selectedDate) listHeading = format(selectedDate, 'M월 d일 EEEE', { locale: ko })

  let body
  if (failedMonth) {
    body = (
      <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <p className="text-body-m font-medium">거래를 불러오지 못했어요</p>
        <p className="text-label text-muted-foreground">연결을 확인하고 다시 시도해 주세요.</p>
        <Button variant="outline" onClick={retry}>
          다시 시도
        </Button>
      </div>
    )
  } else if (loadingMonth) {
    body = <TransactionTableSkeleton />
  } else if (tableList.length === 0) {
    let message = '이날은 기록이 없어요'
    let action: React.ReactNode = null
    if (monthTransactions.length > 0 && filtered.length === 0) {
      message = '조건에 맞는 거래가 없어요'
      action = (
        <Button variant="outline" onClick={resetFilter}>
          필터 지우기
        </Button>
      )
    } else if (monthTransactions.length === 0) {
      message = isSameMonth(month, new Date())
        ? '이번 달에는 아직 기록이 없어요'
        : '이 달에는 거래가 없어요'
      if (canEdit) {
        action = (
          <Button onClick={() => addOnDate(null)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            거래 추가
          </Button>
        )
      }
    } else if (canEdit && dayMode) {
      action = (
        <Button variant="outline" onClick={() => addOnDate(selectedDate)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          해당 날짜에 추가
        </Button>
      )
    }
    body = (
      <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <p className="text-body-m font-medium">{message}</p>
        {action}
      </div>
    )
  } else {
    body = (
      <TransactionTable
        transactions={tableList}
        density={density}
        showDate={!dayMode}
        showAuthor={showAuthor}
        canEdit={canEdit}
        nameOf={nameOf}
        onOpen={openDetail}
        onEdit={(transaction) => openDrawer({ transaction })}
        onCopy={(transaction) => openDrawer({ template: transaction })}
        onDelete={setDeleteTarget}
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-row flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">거래 내역</h1>
        <div className="ml-2 flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="이전 달"
            onClick={() => goToMonth(subMonths(month, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <b className="min-w-[7.5rem] text-center text-body-m tabular-nums" aria-live="polite">
            {monthTitle}
          </b>
          <Button
            variant="ghost"
            size="icon"
            aria-label="다음 달"
            onClick={() => goToMonth(addMonths(month, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <span className="flex-1" />
        <Button
          variant="outline"
          aria-expanded={calendarOpen}
          onClick={() => setCalendarOpen((open) => !open)}
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          {calendarOpen ? '달력 접기' : '달력 펼치기'}
        </Button>
        {canEdit ? (
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            가져오기
          </Button>
        ) : null}
        <Button variant="outline" onClick={() => setExportOpen(true)}>
          <Download className="h-4 w-4" aria-hidden="true" />
          내보내기
        </Button>
        {canEdit ? (
          <Button onClick={() => addOnDate(dayMode ? selectedDate : null)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            거래 추가
            <Kbd className="border-white/40 bg-transparent text-primary-foreground">N</Kbd>
          </Button>
        ) : null}
      </div>

      {isViewer ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-warning-soft px-4 py-3 text-label font-medium text-warning"
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          보기 전용 가계부예요. 거래를 추가하거나 고칠 수 없어요.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="거래 필터">
        {showAuthor && members ? (
          <>
            <ChoiceChip
              selected={filter.createdBy === null}
              onClick={() => changeFilter({ createdBy: null })}
            >
              전체
            </ChoiceChip>
            {members.map((member) => (
              <ChoiceChip
                key={member.userId}
                selected={filter.createdBy === member.userId}
                onClick={() =>
                  changeFilter({
                    createdBy: filter.createdBy === member.userId ? null : member.userId,
                  })
                }
              >
                {nameOf(member.userId)}
              </ChoiceChip>
            ))}
            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          </>
        ) : null}
        {TYPE_OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            selected={filter.type === option.value}
            onClick={() =>
              changeFilter({
                type: option.value,
                // 종류가 바뀌면 그 종류에 없는 카테고리 선택은 푼다
                category1: null,
              })
            }
          >
            {option.label}
          </ChoiceChip>
        ))}
        <div className="w-44">
          <Select
            aria-label="카테고리"
            className="h-8 rounded-full pr-8 pl-3 text-label font-medium"
            value={filter.category1 ?? ''}
            onChange={(event) =>
              changeFilter({
                category1: event.target.value === '' ? null : event.target.value,
              })
            }
          >
            <option value="">전체 카테고리</option>
            {categoryOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </div>
        {hasFilter ? (
          <Button variant="ghost" size="sm" onClick={resetFilter}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            필터 지우기
          </Button>
        ) : null}
        <span className="flex-1" />
        {status === 'ready' || monthTransactions.length > 0 ? (
          <TotalsText {...monthTotals} />
        ) : null}
      </div>

      <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-start">
        {calendarOpen ? (
          <section
            aria-label="달력"
            className="rounded-lg border bg-card p-4 lg:sticky lg:top-0 lg:w-[380px] lg:flex-none"
          >
            <CalendarView
              month={month}
              totals={dayTotals}
              selectedDate={selectedDate}
              loading={loadingMonth}
              onSelectDate={(date) =>
                setSelectedDate((prev) => (prev && isSameDay(prev, date) ? null : date))
              }
            />
          </section>
        ) : null}
        <section
          aria-label="거래 목록"
          className="min-w-0 flex-1 overflow-hidden rounded-lg border bg-card"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <h2 className="text-body-m font-bold">{listHeading}</h2>
            {status === 'ready' || tableList.length > 0 ? <TotalsText {...listTotals} /> : null}
            {dayMode ? (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => setSelectedDate(null)}
              >
                월 전체 보기
              </Button>
            ) : null}
          </div>
          {body}
        </section>
      </div>

      <ImportTransactionModal
        open={importOpen}
        onOpenChange={(open) => {
          setImportOpen(open)
          // 가져온 거래가 검색 결과에도 보이도록 검색 캐시를 비운다
          if (!open) invalidateSearchMonthCache()
        }}
        ledgerId={ledgerId}
      />
      <ExportTransactionModal open={exportOpen} onOpenChange={setExportOpen} ledgerId={ledgerId} />
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="이 거래를 삭제할까요?"
        description="삭제하면 되돌릴 수 없어요."
        confirmLabel="삭제"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
