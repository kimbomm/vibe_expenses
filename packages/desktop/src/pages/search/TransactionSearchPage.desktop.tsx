import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ChoiceChip } from '@vibe/ui-desktop/choice-chip'
import { Input } from '@vibe/ui-desktop/input'
import { Select } from '@vibe/ui-desktop/select'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useCategories } from '@vibe/core/hooks/useCategories'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import type { Transaction } from '@vibe/core/types'
import { WIDE_QUERY, useMediaQuery } from '../../shared/useMediaQuery'
import {
  EMPTY_FILTER,
  countActiveFilters,
  filterTransactions,
  sortByDateDesc,
  type TransactionFilter,
} from '../../features/transaction-list/lib/transactionFilters'
import { monthKeyOf, type SearchPeriod } from '../../features/transaction-search/lib/searchPeriod'
import { useSearchQueryStore } from '../../features/transaction-search/model/searchQueryStore'
import { useTransactionSearch } from '../../features/transaction-search/model/useTransactionSearch'
import { invalidateSearchCache } from '../../features/transaction-search/model/searchCache'
import { openTransactionDetail } from '../../features/transaction-detail/model/transactionDetailStore'
import {
  TransactionTable,
  TransactionTableSkeleton,
} from '../../widgets/transaction-table/ui/TransactionTable.desktop'

const PAGE_SIZE = 100

type PeriodChip = 'recent3' | 'recent12' | 'custom'

const PERIOD_CHIPS: { value: PeriodChip; label: string }[] = [
  { value: 'recent3', label: '최근 3개월' },
  { value: 'recent12', label: '최근 12개월' },
  { value: 'custom', label: '직접 선택' },
]

const TYPE_OPTIONS: { value: TransactionFilter['type']; label: string }[] = [
  { value: 'all', label: '전체 유형' },
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
]

/**
 * PC 거래 검색. 검색어는 상단 바 검색창에서 치고(`/`로 포커스), 이 화면은 기간 칩·필터·결과 표를 맡는다.
 * 현재 가계부만 대상이고, 검색어·필터는 읽어 온 거래를 화면에서 걸러 낸다(입력 중 서버 요청 없음).
 * 서버 조회는 이 화면을 열 때와 기간을 바꿀 때만 한다(최근 3개월 = 월 3개).
 */
export function TransactionSearchPageDesktop() {
  const [searchParams] = useSearchParams()
  const requestedLedgerId = searchParams.get('ledgerId')
  const ledgers = useLedgerStore((state) => state.ledgers)
  const lastLedgerId = localStorage.getItem('lastLedgerId')
  const ledger =
    ledgers.find((l) => l.id === requestedLedgerId) ??
    ledgers.find((l) => l.id === lastLedgerId) ??
    ledgers[0]
  // 가계부가 바뀌면 필터를 새로 시작한다
  return ledger ? <SearchContent key={ledger.id} ledgerId={ledger.id} name={ledger.name} /> : null
}

function SearchContent({ ledgerId, name }: { ledgerId: string; name: string }) {
  const query = useSearchQueryStore((s) => s.query)
  const setQuery = useSearchQueryStore((s) => s.setQuery)
  const nameOf = useLedgerMemberName(ledgerId)
  const members = useLedgerStore((state) => state.ledgers.find((l) => l.id === ledgerId)?.members)
  const wide = useMediaQuery(WIDE_QUERY)

  const [chip, setChip] = useState<PeriodChip>('recent3')
  const [customStart, setCustomStart] = useState(() => {
    const now = new Date()
    return monthKeyOf(new Date(now.getFullYear(), now.getMonth() - 2, 1))
  })
  const [customEnd, setCustomEnd] = useState(() => monthKeyOf(new Date()))
  const [filter, setFilter] = useState<TransactionFilter>(EMPTY_FILTER)
  const [expanded, setExpanded] = useState<{ key: string; count: number } | null>(null)

  const period: SearchPeriod =
    chip === 'custom'
      ? { kind: 'custom', start: customStart, end: customEnd }
      : { kind: 'recent', months: chip === 'recent3' ? 3 : 12 }
  const search = useTransactionSearch(ledgerId, period)

  const { getExpenseCategory1List, getIncomeCategory1List, getPaymentMethod1List } =
    useCategories(ledgerId)
  const expenseCategories = getExpenseCategory1List()
  const incomeCategories = getIncomeCategory1List()
  const categoryOptions =
    filter.type === 'expense'
      ? expenseCategories
      : filter.type === 'income'
        ? incomeCategories
        : Array.from(new Set([...expenseCategories, ...incomeCategories]))
  const paymentOptions = getPaymentMethod1List()

  const hasCondition = query.trim() !== '' || countActiveFilters(filter) > 0
  const results = useMemo(
    () =>
      hasCondition
        ? sortByDateDesc(filterTransactions(search.transactions, { ...filter, query }))
        : [],
    [hasCondition, search.transactions, filter, query]
  )
  // 조건이 바뀌면 처음 100건부터 다시 보인다
  const conditionKey = JSON.stringify([query, filter, chip, customStart, customEnd])
  const visibleCount = expanded && expanded.key === conditionKey ? expanded.count : PAGE_SIZE
  const shown = results.slice(0, visibleCount)
  const showAuthor = (members?.length ?? 0) > 1

  const refreshAfterChange = () => {
    invalidateSearchCache()
    search.retry()
  }
  const openDetail = (transaction: Transaction) =>
    openTransactionDetail({
      ledgerId,
      transaction,
      onSaved: refreshAfterChange,
      onDeleted: refreshAfterChange,
    })

  const clearAll = () => {
    setFilter(EMPTY_FILTER)
    setQuery('')
  }

  let body
  if (search.periodError) {
    body = null
  } else if (search.status === 'error') {
    body = (
      <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <p className="text-body-m font-medium">거래를 불러오지 못했어요</p>
        <p className="text-label text-muted-foreground">연결을 확인하고 다시 시도해 주세요.</p>
        <Button variant="outline" onClick={search.retry}>
          다시 시도
        </Button>
      </div>
    )
  } else if (search.status !== 'ready') {
    body = <TransactionTableSkeleton />
  } else if (!hasCondition) {
    body = (
      <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
        <Search className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-body-m font-medium">찾을 거래를 입력해 보세요</p>
        <p className="text-label text-muted-foreground">
          상단 바 검색창에 내역·메모·카테고리·결제수단을 입력하거나 위에서 조건을 골라요.
        </p>
      </div>
    )
  } else if (results.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <p className="text-body-m font-medium">
          {query.trim() ? `'${query.trim()}'와 맞는 거래가 없어요` : '조건에 맞는 거래가 없어요'}
        </p>
        <p className="text-label text-muted-foreground">기간을 늘리거나 필터를 지워 보세요.</p>
        <Button variant="outline" onClick={clearAll}>
          필터 지우기
        </Button>
      </div>
    )
  } else {
    body = (
      <>
        <TransactionTable
          transactions={shown}
          density={wide ? 'full' : 'compact'}
          showDate
          showAuthor={showAuthor}
          // 검색 결과 행은 누르면 상세로 가고, 수정·복사·삭제는 상세 안에서 한다
          canEdit={false}
          nameOf={nameOf}
          onOpen={openDetail}
          onEdit={openDetail}
          onCopy={openDetail}
          onDelete={openDetail}
        />
        {results.length > shown.length ? (
          <div className="flex justify-center border-t px-4 py-3">
            <Button
              variant="outline"
              onClick={() => setExpanded({ key: conditionKey, count: visibleCount + PAGE_SIZE })}
            >
              더 보기 ({shown.length}/{results.length}건)
            </Button>
          </div>
        ) : null}
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-row flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-bold">거래 검색</h1>
        <span className="text-label text-muted-foreground">{name}에서 찾는 중</span>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="검색 기간">
        {PERIOD_CHIPS.map((option) => (
          <ChoiceChip
            key={option.value}
            selected={chip === option.value}
            onClick={() => setChip(option.value)}
          >
            {option.label}
          </ChoiceChip>
        ))}
        {chip === 'custom' ? (
          <>
            <Input
              type="month"
              aria-label="시작월"
              className="h-8 w-40"
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => setCustomStart(event.target.value)}
            />
            <span aria-hidden="true">~</span>
            <Input
              type="month"
              aria-label="끝월"
              className="h-8 w-40"
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => setCustomEnd(event.target.value)}
            />
          </>
        ) : null}
        {search.periodError ? (
          <p role="alert" className="text-label font-medium text-expense">
            {search.periodError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="거래 필터">
        {TYPE_OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            selected={filter.type === option.value}
            onClick={() => setFilter((prev) => ({ ...prev, type: option.value, category1: null }))}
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
              setFilter((prev) => ({
                ...prev,
                category1: event.target.value === '' ? null : event.target.value,
              }))
            }
          >
            <option value="">전체 카테고리</option>
            {categoryOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-44">
          <Select
            aria-label="결제수단"
            className="h-8 rounded-full pr-8 pl-3 text-label font-medium"
            value={filter.payment1 ?? ''}
            onChange={(event) =>
              setFilter((prev) => ({
                ...prev,
                payment1: event.target.value === '' ? null : event.target.value,
              }))
            }
          >
            <option value="">전체 결제수단</option>
            {paymentOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>
        {hasCondition ? (
          <Button variant="ghost" size="sm" onClick={clearAll}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            필터 지우기
          </Button>
        ) : null}
        <span className="flex-1" />
        {hasCondition && search.status === 'ready' ? (
          <span className="text-label text-muted-foreground tabular-nums" aria-live="polite">
            결과 {results.length}건
          </span>
        ) : null}
      </div>

      <section aria-label="검색 결과" className="overflow-hidden rounded-lg border bg-card">
        {body}
      </section>
    </div>
  )
}
