import { useCallback, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { addDays, addMonths, format } from 'date-fns'
import { ko } from 'date-fns/locale'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, ReceiptText } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ChoiceChip } from '@vibe/ui-mobile/ChoiceChip'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { Fab } from '@vibe/ui-mobile/Fab'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { StackScreen } from '@vibe/ui-mobile/StackScreen'
import { Avatar } from '@vibe/ui-mobile/Avatar'
import {
  monthKeyToDate,
  parseTransactionsRouteState,
} from '@vibe/core/config/transactionsRouteState'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import {
  summarizeByDay,
  transactionsOnDay,
} from '@vibe/core/features/transaction-history/lib/dayGroups'
import { useLedgerMonth } from '@vibe/core/features/transaction-history/model/useLedgerMonth'
import {
  EMPTY_TRANSACTION_FILTER,
  filterTransactions,
  sumTransactions,
} from '@vibe/core/features/transaction-search/lib/filterTransactions'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { toMonthKey } from '@vibe/core/features/transaction-search/lib/searchPeriod'
import type { Transaction } from '@vibe/core/types'
import { useTransactionDetail } from '../../features/transaction-detail/model/useTransactionDetail'
import { useTransactionSheet } from '../../features/transaction-create/model/useTransactionSheet'
import { formatWon } from '../../shared/formatWon'
import { CalendarViewMobile } from '../../widgets/transaction-calendar/ui/CalendarView.mobile'
import { TransactionList } from '../../widgets/transaction-list/ui/mobile/TransactionList'
import { TRANSACTION_ROW_HEIGHT } from '../../widgets/transaction-list/ui/mobile/TransactionRow'

type ViewMode = 'calendar' | 'list'
const VIEW_OPTIONS = [
  { value: 'calendar' as const, label: '캘린더' },
  { value: 'list' as const, label: '목록' },
]

// 검색 등 다른 화면에 다녀와도 보기 방식은 유지한다(값은 화면 설정일 뿐 거래 정보가 아니다)
let lastViewMode: ViewMode = 'calendar'

function monthKeyOf(date: Date) {
  return toMonthKey(date.getFullYear(), date.getMonth() + 1)
}

/**
 * 모바일 내역: 월 캘린더 또는 목록, 날짜를 누르면 쌓이는 날짜 상세.
 * 행을 누르면 상세 시트, 왼쪽으로 밀면 복사·수정·삭제. 날짜 이동은 앱 바 화살표로만 한다.
 * 월을 바꿀 때만 그 달을 조회하고, 같은 달 재진입은 캐시를 쓴다(읽기: 월 1개).
 */
export function TransactionsPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  // 가계부를 바꾸면 작성자·카테고리 필터와 날짜 상세를 처음으로 돌린다
  return ledgerId ? <TransactionsScreen key={ledgerId} ledgerId={ledgerId} /> : null
}

function TransactionsScreen({ ledgerId }: { ledgerId: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  // 홈의 "많이 쓴 곳"에서 넘어오면 월과 카테고리 이름만 state로 받는다
  const [routeState] = useState(() => parseTransactionsRouteState(location.state))
  const [month, setMonth] = useState(() => routeState.month ?? monthKeyOf(new Date()))
  const [categoryFilter, setCategoryFilter] = useState<string | null>(routeState.category ?? null)
  const [authorId, setAuthorId] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [view, setViewState] = useState<ViewMode>(lastViewMode)
  const setView = (next: ViewMode) => {
    lastViewMode = next
    setViewState(next)
  }

  const { canEdit } = useLedgerPermission(ledgerId)
  const members = useLedgerStore((state) => state.ledgers.find((l) => l.id === ledgerId)?.members)
  const nameOf = useLedgerMemberName(ledgerId)
  const shared = (members?.length ?? 0) > 1
  const openCreate = useTransactionSheet((state) => state.openCreate)
  const openEdit = useTransactionSheet((state) => state.openEdit)
  const openCopy = useTransactionSheet((state) => state.openCopy)
  const openDetail = useTransactionDetail((state) => state.openDetail)
  const openDelete = useTransactionDetail((state) => state.openDelete)

  const { status, transactions: monthTransactions, retry } = useLedgerMonth(ledgerId, month)
  const monthDate = monthKeyToDate(month) ?? new Date()

  const filtered = useMemo(
    () =>
      filterTransactions(monthTransactions, {
        ...EMPTY_TRANSACTION_FILTER,
        createdBy: authorId,
        // 홈의 "많이 쓴 곳"은 지출 합계라 대분류 이름은 지출 거래에만 건다
        type: categoryFilter ? 'expense' : 'all',
        category1: categoryFilter,
      }),
    [monthTransactions, authorId, categoryFilter]
  )
  const totals = useMemo(() => sumTransactions(filtered), [filtered])
  const summaries = useMemo(() => summarizeByDay(filtered), [filtered])
  const dayTransactions = useMemo(
    () => (selectedDate ? transactionsOnDay(filtered, selectedDate) : []),
    [filtered, selectedDate]
  )

  const loading = status === 'loading'
  const failed = status === 'error'

  const shiftMonth = (delta: number) => setMonth(monthKeyOf(addMonths(monthDate, delta)))

  const shiftDay = (delta: number) => {
    if (!selectedDate) return
    const next = addDays(selectedDate, delta)
    setSelectedDate(next)
    setMonth(monthKeyOf(next))
  }

  // 저장하면 저장한 거래의 달로 이동한다. 날짜 상세가 열려 있으면 그 날짜로
  const goToSaved = useCallback((savedDate: Date) => {
    setMonth(monthKeyOf(savedDate))
    setSelectedDate((current) => (current ? savedDate : current))
  }, [])

  const clearCategory = () => {
    setCategoryFilter(null)
    // 새로고침해도 필터가 되살아나지 않게 history state를 비운다
    navigate(location.pathname, { replace: true, state: null })
  }

  const handlers = {
    onOpen: (tx: Transaction) => openDetail(ledgerId, tx, { onSaved: goToSaved }),
    onEdit: (tx: Transaction) => openEdit(ledgerId, tx, { onSaved: goToSaved }),
    onCopy: (tx: Transaction) => openCopy(ledgerId, tx, { onSaved: goToSaved }),
    onDelete: (tx: Transaction) => openDelete(ledgerId, tx),
  }

  const listBody = (items: Transaction[], options: { groupHeaders: boolean }) => {
    if (loading && items.length === 0) {
      return <ListSkeleton rows={5} rowHeight={TRANSACTION_ROW_HEIGHT} />
    }
    if (failed && items.length === 0) {
      return <ErrorState title="거래를 불러오지 못했어요" onRetry={retry} />
    }
    return (
      <TransactionList
        transactions={items}
        swipeable={canEdit}
        nameOf={shared ? nameOf : undefined}
        groupHeaders={options.groupHeaders}
        {...handlers}
      />
    )
  }

  const monthEmpty = status === 'ready' && monthTransactions.length === 0
  const noMatch = status === 'ready' && !monthEmpty && filtered.length === 0

  const addButton = (date: Date | undefined) =>
    canEdit ? (
      <Button onClick={() => openCreate(ledgerId, date, { onSaved: goToSaved })}>
        <Plus className="h-5 w-5" aria-hidden="true" />
        {date ? `${format(date, 'M월 d일')}에 추가` : '거래 추가'}
      </Button>
    ) : undefined

  return (
    <div className="-mt-3 pb-fab-clearance">
      <SegmentedControl label="보기 방식" options={VIEW_OPTIONS} value={view} onChange={setView} />

      <div className="flex h-14 items-center justify-between">
        <IconButton label="이전 달" onClick={() => shiftMonth(-1)}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <div className="text-center" aria-live="polite">
          <b className="block text-body-m tabular-nums">
            {monthDate.getFullYear()}년 {monthDate.getMonth() + 1}월
          </b>
          <span className="block text-caption text-muted-foreground tabular-nums">
            {loading && filtered.length === 0 ? (
              '불러오는 중'
            ) : (
              <>
                수입 <span className="text-income">{formatWon(totals.income)}</span> · 지출{' '}
                {formatWon(totals.expense)}
              </>
            )}
          </span>
        </div>
        <IconButton label="다음 달" onClick={() => shiftMonth(1)}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      </div>

      {categoryFilter || (shared && members) ? (
        <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
          {categoryFilter ? (
            <ChoiceChip selected toggle={false} onClick={clearCategory}>
              {categoryFilter} 지출
              <span className="font-normal text-muted-foreground">필터 해제</span>
            </ChoiceChip>
          ) : null}
          {shared && members ? (
            <>
              <ChoiceChip selected={authorId === null} onClick={() => setAuthorId(null)}>
                전체
              </ChoiceChip>
              {members.map((member) => (
                <ChoiceChip
                  key={member.userId}
                  selected={authorId === member.userId}
                  onClick={() => setAuthorId(authorId === member.userId ? null : member.userId)}
                  icon={<Avatar name={nameOf(member.userId)} className="h-5 w-5 text-[10px]" />}
                >
                  {nameOf(member.userId)}
                </ChoiceChip>
              ))}
            </>
          ) : null}
        </div>
      ) : null}

      {view === 'calendar' ? (
        <>
          <CalendarViewMobile
            month={monthDate}
            summaries={summaries}
            busy={loading}
            onMonthChange={(next) => setMonth(monthKeyOf(next))}
            onSelectDay={(day) => setSelectedDate(day)}
          />
          {failed ? <ErrorState title="거래를 불러오지 못했어요" onRetry={retry} /> : null}
          {monthEmpty ? (
            <EmptyState
              icon={<ReceiptText className="h-8 w-8" aria-hidden="true" />}
              title="이 달에는 기록이 없어요"
              description={canEdit ? '금액만 누르고 카테고리를 고르면 끝나요.' : undefined}
              action={addButton(undefined)}
            />
          ) : null}
          {noMatch ? (
            <EmptyState
              icon={<ReceiptText className="h-8 w-8" aria-hidden="true" />}
              title="조건에 맞는 거래가 없어요"
              description="작성자나 카테고리 필터를 바꿔 보세요."
            />
          ) : null}
        </>
      ) : monthEmpty ? (
        <EmptyState
          icon={<ReceiptText className="h-8 w-8" aria-hidden="true" />}
          title="이 달에는 기록이 없어요"
          description={canEdit ? '금액만 누르고 카테고리를 고르면 끝나요.' : undefined}
          action={addButton(undefined)}
        />
      ) : noMatch ? (
        <EmptyState
          icon={<ReceiptText className="h-8 w-8" aria-hidden="true" />}
          title="조건에 맞는 거래가 없어요"
          description="작성자나 카테고리 필터를 바꿔 보세요."
        />
      ) : (
        listBody(filtered, { groupHeaders: true })
      )}

      <StackScreen
        open={selectedDate !== null}
        onClose={() => setSelectedDate(null)}
        title={selectedDate ? format(selectedDate, 'M월 d일 EEEE', { locale: ko }) : ''}
        actions={
          <>
            <IconButton label="이전 날" onClick={() => shiftDay(-1)}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </IconButton>
            <IconButton label="다음 날" onClick={() => shiftDay(1)}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          </>
        }
      >
        {selectedDate ? (
          <div className="px-4 pb-fab-clearance">
            <div className="flex items-baseline justify-between py-3 text-label text-muted-foreground">
              <span>{dayTransactions.length}건</span>
              <span className="tabular-nums">
                {(() => {
                  const day = sumTransactions(dayTransactions)
                  return (
                    <>
                      {day.expense > 0 ? `지출 −${formatWon(day.expense)}` : ''}
                      {day.income > 0 && day.expense > 0 ? ' · ' : ''}
                      {day.income > 0 ? (
                        <span className="text-income">수입 +{formatWon(day.income)}</span>
                      ) : null}
                    </>
                  )
                })()}
              </span>
            </div>
            {dayTransactions.length === 0 && !loading && !failed ? (
              <EmptyState
                icon={<CalendarDays className="h-8 w-8" aria-hidden="true" />}
                title="이날은 기록이 없어요"
                description={canEdit ? '필요하면 지금 추가할 수 있어요.' : undefined}
                action={addButton(selectedDate)}
              />
            ) : (
              listBody(dayTransactions, { groupHeaders: false })
            )}
          </div>
        ) : null}
        {selectedDate && canEdit ? (
          <Fab
            label={`${format(selectedDate, 'M월 d일')}에 거래 추가`}
            onClick={() => openCreate(ledgerId, selectedDate, { onSaved: goToSaved })}
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
          </Fab>
        ) : null}
      </StackScreen>

      {canEdit && !selectedDate ? (
        <Fab
          label="거래 추가"
          onClick={() => openCreate(ledgerId, undefined, { onSaved: goToSaved })}
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
        </Fab>
      ) : null}
    </div>
  )
}
