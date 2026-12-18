import { useState, useMemo, useEffect, useCallback } from 'react'
import { useSwipeable } from 'react-swipeable'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Card } from '@vibe/ui-desktop/card'
import { Button } from '@vibe/ui-desktop/button'
import { Select } from '@vibe/ui-desktop/select'
import { Label } from '@vibe/ui-desktop/label'
import {
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Edit,
  Trash2,
  Upload,
  Download,
  Copy,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react'
import { isSameDay, format, addDays } from 'date-fns'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { formatCurrency, formatDateString } from '@vibe/core/lib/utils'
import {
  monthKeyToDate,
  parseTransactionsRouteState,
} from '@vibe/core/config/transactionsRouteState'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import { cn } from '@vibe/core/lib/utils'
import { CalendarViewMobile as CalendarView } from '../../widgets/transaction-calendar/ui/CalendarView.mobile'
import { useTransactionSheet } from '../../features/transaction-create/model/useTransactionSheet'
import { ImportTransactionModalMobile as ImportTransactionModal } from '../../features/transaction-import/ui/mobile/ImportTransactionModalMobile'
import { ExportTransactionModalMobile as ExportTransactionModal } from '../../features/transaction-export/ui/mobile/ExportTransactionModalMobile'
import type { Transaction } from '@vibe/core/types'
import { daySwipeDelta } from '../../config/swipeNavigation'

export function TransactionsPageMobile() {
  const { ledgerId } = useParams()
  // 홈의 "많이 쓴 곳"에서 넘어오면 월과 카테고리 이름만 state로 받는다(PR-5에서 내역 화면을 다시 만들 때 이어받는다)
  const location = useLocation()
  const navigate = useNavigate()
  const [routeState] = useState(() => parseTransactionsRouteState(location.state))
  const [currentMonth, setCurrentMonth] = useState(
    () => monthKeyToDate(routeState.month) ?? new Date()
  )
  const [categoryFilter, setCategoryFilter] = useState<string | null>(routeState.category ?? null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const { canEdit } = useLedgerPermission(ledgerId)

  // 빈 배열을 상수로 정의하여 같은 참조를 유지
  const EMPTY_ARRAY: Transaction[] = []

  const storeTransactions = useTransactionStore((state) => {
    if (!ledgerId) return EMPTY_ARRAY
    return state.transactions[ledgerId] || EMPTY_ARRAY
  })
  const fetchTransactionsByMonth = useTransactionStore((state) => state.fetchTransactionsByMonth)
  const deleteTransaction = useTransactionStore((state) => state.deleteTransaction)
  const currentLedger = useLedgerStore((state) =>
    ledgerId ? (state.ledgers.find((l) => l.id === ledgerId) ?? null) : null
  )

  // 거래 입력 시트(셸 전역). 저장하면 저장한 거래의 날짜로 이동한다(내역 탭의 기존 동작)
  const openCreate = useTransactionSheet((state) => state.openCreate)
  const openEdit = useTransactionSheet((state) => state.openEdit)
  const openCopy = useTransactionSheet((state) => state.openCopy)
  const goToSavedDate = useCallback((savedDate: Date) => {
    setSelectedDate(savedDate)
    setCurrentMonth(new Date(savedDate.getFullYear(), savedDate.getMonth(), 1))
  }, [])

  // 작성자 정보 가져오기
  const getCreatorInfo = (userId: string) => {
    if (!currentLedger) return null

    // 가계부 소유자인 경우
    if (currentLedger.ownerId === userId) {
      const ownerMember = currentLedger.members.find((m) => m.userId === currentLedger.ownerId)
      return ownerMember || { name: '소유자', email: '' }
    }

    // 멤버인 경우
    const member = currentLedger.members.find((m) => m.userId === userId)
    return member || null
  }

  // 필터용 멤버 목록 (소유자 + 멤버)
  const filterMembers = useMemo(() => {
    if (!currentLedger) return []

    const members: Array<{ userId: string; name: string; isOwner: boolean }> = []

    // 소유자 추가
    const ownerMember = currentLedger.members.find((m) => m.userId === currentLedger.ownerId)
    if (ownerMember) {
      members.push({
        userId: currentLedger.ownerId,
        name: ownerMember.name,
        isOwner: true,
      })
    }

    // 일반 멤버 추가 (소유자 제외)
    currentLedger.members.forEach((member) => {
      if (member.userId !== currentLedger.ownerId) {
        members.push({
          userId: member.userId,
          name: member.name,
          isOwner: false,
        })
      }
    })

    return members
  }, [currentLedger])

  // ledgerId 변경 시 필터 초기화
  const [prevLedgerId, setPrevLedgerId] = useState<string | undefined>(ledgerId)
  if (prevLedgerId !== ledgerId) {
    setPrevLedgerId(ledgerId)
    if (prevLedgerId !== undefined) setSelectedUserId(null)
  }

  // 가계부별 거래내역 조회 (페이지 마운트 시, 월별 조회)
  useEffect(() => {
    if (!ledgerId || !currentLedger?.encryptionKey) return

    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth() + 1
    fetchTransactionsByMonth(ledgerId, year, month)
  }, [ledgerId, currentMonth, fetchTransactionsByMonth, currentLedger?.encryptionKey])

  // 필터링된 거래 목록 (캘린더용) - currentMonth + 작성자 기준으로 필터링
  const allFilteredTransactions = useMemo(() => {
    if (!ledgerId) return []

    return storeTransactions.filter((t) => {
      const transactionDate = new Date(t.date)
      const monthMatch =
        transactionDate.getFullYear() === currentMonth.getFullYear() &&
        transactionDate.getMonth() === currentMonth.getMonth()

      // 작성자 필터 적용
      const userMatch = selectedUserId === null || t.createdBy === selectedUserId

      // 홈의 "많이 쓴 곳"은 지출 합계라 지출 거래만 거른다(PC와 같음)
      const categoryMatch =
        categoryFilter === null || (t.type === 'expense' && t.category1 === categoryFilter)

      return monthMatch && userMatch && categoryMatch
    })
  }, [ledgerId, currentMonth, storeTransactions, selectedUserId, categoryFilter])

  // 선택된 날짜의 거래 목록 (날짜 클릭 시)
  const transactions = useMemo(() => {
    if (selectedDate) {
      return allFilteredTransactions
        .filter((t) => isSameDay(new Date(t.date), selectedDate))
        .sort((a, b) => b.date.getTime() - a.date.getTime())
    }
    return allFilteredTransactions.sort((a, b) => b.date.getTime() - a.date.getTime())
  }, [allFilteredTransactions, selectedDate])

  const shiftSelectedDate = useCallback(
    (direction: -1 | 1) => {
      if (!selectedDate) return

      const nextDate = addDays(selectedDate, direction)
      setSelectedDate(nextDate)

      const monthChanged =
        nextDate.getMonth() !== currentMonth.getMonth() ||
        nextDate.getFullYear() !== currentMonth.getFullYear()

      if (monthChanged) {
        setCurrentMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1))
      }
    },
    [selectedDate, currentMonth]
  )

  const dayListSwipeHandlers = useSwipeable({
    onSwipedLeft: () => shiftSelectedDate(1),
    onSwipedRight: () => shiftSelectedDate(-1),
    delta: daySwipeDelta,
    preventScrollOnSwipe: true,
    trackTouch: true,
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold">거래 내역</h1>
          <p className="mt-1 text-muted-foreground">수입과 지출을 기록하세요</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          {canEdit && (
            <>
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  // 날짜를 고른 상태면 그 날짜로, 아니면 오늘로 시작한다
                  if (ledgerId)
                    openCreate(ledgerId, selectedDate ?? new Date(), { onSaved: goToSavedDate })
                }}
              >
                <Plus className="mr-2 h-5 w-5" />
                거래 추가
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setImportOpen(true)
                }}
              >
                <Upload className="mr-2 h-5 w-5" />
                일괄 업로드
              </Button>
            </>
          )}
          <Button
            size="lg"
            variant="outline"
            className="w-full"
            onClick={() => {
              setExportOpen(true)
            }}
          >
            <Download className="mr-2 h-5 w-5" />
            내보내기
          </Button>
        </div>
      </div>

      {categoryFilter ? (
        <div>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter(null)
              // 새로고침해도 필터가 되살아나지 않게 history state를 비운다
              navigate(location.pathname, { replace: true, state: null })
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-3.5 text-sm font-bold text-primary-ink"
          >
            {categoryFilter} 지출
            <span className="font-normal text-muted-foreground">필터 해제</span>
          </button>
        </div>
      ) : null}

      {/* 작성자 필터 */}
      {currentLedger && filterMembers.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="user-filter" className="text-sm font-medium">
            작성자 필터
          </Label>
          <Select
            id="user-filter"
            value={selectedUserId || ''}
            onChange={(e) => {
              setSelectedUserId(e.target.value === '' ? null : e.target.value)
            }}
            className="w-full"
          >
            <option value="">전체</option>
            {filterMembers.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.name}
                {member.isOwner && ' (소유자)'}
              </option>
            ))}
          </Select>
        </div>
      )}

      {/* 캘린더 뷰 또는 리스트 뷰 */}
      {!selectedDate ? (
        <div className="-mx-4">
          <CalendarView
            transactions={allFilteredTransactions}
            currentDate={currentMonth}
            onDateChange={(date) => {
              setCurrentMonth(date)
            }}
            onDateClick={(date) => {
              setSelectedDate(date)
            }}
          />
        </div>
      ) : (
        <>
          <div className="space-y-2 rounded-lg border bg-muted/50 p-3">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => shiftSelectedDate(-1)}
                aria-label="이전 날"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="min-w-0 flex-1 text-center">
                <h3 className="font-semibold">{format(selectedDate, 'yyyy년 M월 d일')}</h3>
                <p className="text-xs text-muted-foreground">거래 내역</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => shiftSelectedDate(1)}
                aria-label="다음 날"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
            <div className="flex justify-center border-t border-border/60 pt-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3"
                onClick={() => {
                  setSelectedDate(null)
                }}
              >
                <Calendar className="h-4 w-4" />
                캘린더로 돌아가기
              </Button>
            </div>
          </div>
          {/* 거래 목록 (좌우 스와이프로 날짜 변경) */}
          <div {...dayListSwipeHandlers} className="space-y-4 touch-pan-y">
            {transactions.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">선택한 조건에 맞는 거래 내역이 없습니다.</p>
              </Card>
            ) : (
              transactions.map((transaction) => (
                <Card key={transaction.id} className="relative p-3">
                  <div className="flex flex-col gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className={cn(
                          'shrink-0 rounded-lg p-2',
                          transaction.type === 'income'
                            ? 'bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400'
                            : 'bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400'
                        )}
                      >
                        {transaction.type === 'income' ? (
                          <ArrowUpRight className="h-5 w-5" />
                        ) : (
                          <ArrowDownRight className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-semibold">
                          {getTransactionTitle(transaction)}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span>{transaction.category1}</span>
                          <span>·</span>
                          <span>{transaction.category2}</span>
                          {transaction.paymentMethod1 && (
                            <>
                              <span>·</span>
                              <span>{transaction.paymentMethod1}</span>
                            </>
                          )}
                        </div>
                        {transaction.memo && (
                          <div className="mt-1 text-sm text-muted-foreground">
                            {transaction.memo}
                          </div>
                        )}
                        {transaction.createdBy && (
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            {(() => {
                              const creator = getCreatorInfo(transaction.createdBy)
                              if (!creator) return null
                              return (
                                <>
                                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary-ink">
                                    {creator.name.charAt(0)}
                                  </div>
                                  <span>{creator.name}</span>
                                </>
                              )
                            })()}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="shrink-0 text-right">
                        <div
                          className={cn(
                            'text-lg font-bold',
                            transaction.type === 'income' ? 'text-green-600' : 'text-red-600'
                          )}
                        >
                          {transaction.type === 'income' ? '+' : '-'}
                          {formatCurrency(transaction.amount)}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {formatDateString(transaction.date)}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label="수정"
                            onClick={() => {
                              if (ledgerId)
                                openEdit(ledgerId, transaction, { onSaved: goToSavedDate })
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label="복사"
                            onClick={() => {
                              if (ledgerId)
                                openCopy(ledgerId, transaction, { onSaved: goToSavedDate })
                            }}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={async () => {
                              if (confirm('정말 삭제하시겠습니까?')) {
                                try {
                                  await deleteTransaction(transaction.id)
                                } catch (error) {
                                  console.error('거래 삭제 실패:', error)
                                  alert('거래 삭제에 실패했습니다.')
                                }
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </>
      )}

      {/* 거래 추가/수정 폼 */}
      {ledgerId && (
        <>
          <ImportTransactionModal
            open={importOpen}
            onOpenChange={setImportOpen}
            ledgerId={ledgerId}
          />
          <ExportTransactionModal
            open={exportOpen}
            onOpenChange={setExportOpen}
            ledgerId={ledgerId}
          />
        </>
      )}
    </div>
  )
}
