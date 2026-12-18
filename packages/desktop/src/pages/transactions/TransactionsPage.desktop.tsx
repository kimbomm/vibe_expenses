import { useState, useMemo, useEffect } from 'react'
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
  X,
} from 'lucide-react'
import { isSameDay, format } from 'date-fns'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { formatCurrency, formatDateString } from '@vibe/core/lib/utils'
import { cn } from '@vibe/core/lib/utils'
import { CalendarViewDesktop as CalendarView } from '../../widgets/transaction-calendar/ui/CalendarView.desktop'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import {
  openTransactionDrawer,
  type TransactionDrawerRequest,
} from '../../features/transaction-create/model/transactionDrawerStore'
import { ImportTransactionModalDesktop as ImportTransactionModal } from '../../features/transaction-import/ui/desktop/ImportTransactionModalDesktop'
import { ExportTransactionModalDesktop as ExportTransactionModal } from '../../features/transaction-export/ui/desktop/ExportTransactionModalDesktop'
import { parseTransactionsRouteState } from '@vibe/core/features/home-dashboard/model/transactionsRouteState'
import type { Transaction } from '@vibe/core/types'

export function TransactionsPageDesktop() {
  const { ledgerId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  // 홈의 "많이 쓴 곳"에서 넘어오면 그 달과 지출 카테고리로 연다(라우터 state에는 이름·월만 있다)
  const [routeFilter] = useState(() => parseTransactionsRouteState(location.state))
  const [categoryFilter, setCategoryFilter] = useState<string | null>(routeFilter?.category ?? null)
  const [currentMonth, setCurrentMonth] = useState(
    routeFilter ? new Date(routeFilter.month.year, routeFilter.month.month - 1, 1) : new Date()
  )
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

  // 거래 입력 드로어에서 저장하면 그 거래의 날짜로 이동한다. 그 달의 거래는 저장할 때 이미 불러왔다
  const handleSaved = (savedDate: Date) => {
    setSelectedDate(savedDate)
    setCurrentMonth(new Date(savedDate.getFullYear(), savedDate.getMonth(), 1))
  }
  const openDrawer = (request: Omit<TransactionDrawerRequest, 'ledgerId' | 'onSaved'>) => {
    if (ledgerId) openTransactionDrawer({ ledgerId, ...request, onSaved: handleSaved })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-row items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">거래 내역</h1>
          <p className="mt-1 text-muted-foreground">수입과 지출을 기록하세요</p>
        </div>
        <div className="flex flex-row gap-2">
          {canEdit && (
            <>
              <Button
                size="lg"
                className="w-auto"
                onClick={() =>
                  // 날짜를 골라 둔 상태면 그 날짜, 아니면 오늘이 기본값
                  openDrawer({ date: selectedDate ?? new Date() })
                }
              >
                <Plus className="mr-2 h-5 w-5" />
                거래 추가
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-auto"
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
            className="w-auto"
            onClick={() => {
              setExportOpen(true)
            }}
          >
            <Download className="mr-2 h-5 w-5" />
            내보내기
          </Button>
        </div>
      </div>

      {/* 홈에서 넘어온 카테고리 필터 */}
      {categoryFilter !== null && (
        <div className="flex flex-row items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border bg-accent py-1 pr-1 pl-3 text-sm font-medium">
            {categoryFilter} 지출만 보는 중
            <button
              type="button"
              aria-label="카테고리 필터 해제"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
              onClick={() => {
                setCategoryFilter(null)
                // 새로고침·뒤로가기로 필터가 되살아나지 않게 state를 비운다
                navigate(location.pathname, { replace: true, state: null })
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        </div>
      )}

      {/* 작성자 필터 */}
      {currentLedger && filterMembers.length > 0 && (
        <div className="flex flex-row items-center gap-4">
          <Label htmlFor="user-filter" className="text-sm font-medium">
            작성자 필터
          </Label>
          <Select
            id="user-filter"
            value={selectedUserId || ''}
            onChange={(e) => {
              setSelectedUserId(e.target.value === '' ? null : e.target.value)
            }}
            className="w-[200px]"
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
        <div className="mx-0">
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
          <div className="flex items-center justify-between rounded-lg border bg-muted/50 p-3">
            <h3 className="font-semibold">{format(selectedDate, 'yyyy년 M월 d일')} 거래 내역</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedDate(null)
              }}
            >
              캘린더로 돌아가기
            </Button>
          </div>
          {/* 거래 목록 */}
          <div className="space-y-4">
            {transactions.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">선택한 조건에 맞는 거래 내역이 없습니다.</p>
              </Card>
            ) : (
              transactions.map((transaction) => (
                <Card key={transaction.id} className="relative p-4">
                  <div className="flex flex-row items-center justify-between gap-4">
                    <div className="flex min-w-0 flex-1 items-center gap-4">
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
                    <div className="flex flex-row items-center gap-2">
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
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10"
                            onClick={() => openDrawer({ transaction })}
                            aria-label="수정"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10"
                            onClick={() => openDrawer({ template: transaction })}
                            aria-label="복사"
                            title="복사"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10"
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
