import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { AppBar } from '@vibe/ui-mobile/AppBar'
import { Button } from '@vibe/ui-mobile/Button'
import { ChoiceChip } from '@vibe/ui-mobile/ChoiceChip'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { TextField } from '@vibe/ui-mobile/TextField'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useTransactionSearch } from '@vibe/core/features/transaction-search/model/useTransactionSearch'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { monthKeyOf } from '@vibe/core/features/transaction-search/lib/searchPeriod'
import type { Transaction } from '@vibe/core/types'
import { FilterSheet } from '../../features/transaction-search/ui/mobile/FilterSheet'
import { useTransactionDetail } from '../../features/transaction-detail/model/useTransactionDetail'
import { formatWon } from '../../shared/formatWon'
import { useCurrentLedger } from '../../widgets/layout/main-layout/model/useCurrentLedger'
import { useGoBack } from '../../widgets/layout/main-layout/model/useGoBack'
import { TransactionList } from '../../widgets/transaction-list/ui/mobile/TransactionList'
import { TRANSACTION_ROW_HEIGHT } from '../../widgets/transaction-list/ui/mobile/TransactionRow'

/**
 * 모바일 검색(쌓이는 화면, 앱 바에 입력창). 현재 가계부만 대상이다.
 * 입력과 필터는 이미 읽은 거래를 거르므로 서버 요청이 없고, 기간 칩을 바꿀 때만 월 단위로 조회한다.
 * 읽기: 기본 최근 3개월 = 월 3개(진입 시 1회), 12개월 = 이미 읽은 3개월을 뺀 9개월 추가.
 */
export function TransactionSearchPageMobile() {
  const [params] = useSearchParams()
  const { currentLedgerId } = useCurrentLedger()
  const ledgers = useLedgerStore((state) => state.ledgers)
  const requested = params.get('ledgerId')
  // 내 가계부가 아닌 id는 건너뛴다(목록을 받기 전에는 요청한 값을 그대로 쓴다)
  const ledgerId =
    requested && (ledgers.length === 0 || ledgers.some((l) => l.id === requested))
      ? requested
      : currentLedgerId
  return ledgerId ? <SearchScreen key={ledgerId} ledgerId={ledgerId} /> : null
}

const PERIODS = [
  { kind: 'recent3' as const, label: '최근 3개월' },
  { kind: 'recent12' as const, label: '최근 12개월' },
  { kind: 'custom' as const, label: '직접 선택' },
]

function SearchScreen({ ledgerId }: { ledgerId: string }) {
  const goBack = useGoBack(ledgerId)
  const inputRef = useRef<HTMLInputElement>(null)
  const search = useTransactionSearch(ledgerId)
  const ledger = useLedgerStore((state) => state.ledgers.find((l) => l.id === ledgerId))
  const members = ledger?.members
  const nameOf = useLedgerMemberName(ledgerId)
  const openDetail = useTransactionDetail((state) => state.openDetail)
  const [filterOpen, setFilterOpen] = useState(false)

  const { filter, status, results, totals, period } = search
  const hasCondition = filter.query.trim() !== '' || search.activeFilterCount > 0

  // 수정·삭제 뒤에는 영향받는 달만 다시 읽는다
  const afterChange = (tx: Transaction) => (savedDate?: Date) =>
    search.invalidateMonths(
      [monthKeyOf(tx.date), savedDate ? monthKeyOf(savedDate) : ''].filter(Boolean)
    )
  const open = (tx: Transaction) =>
    openDetail(ledgerId, tx, {
      onSaved: (savedDate) => afterChange(tx)(savedDate),
      onDeleted: () => afterChange(tx)(),
    })

  const sheetValue = {
    type: filter.type,
    category1: filter.category1,
    category2: filter.category2,
    payment1: filter.payment1,
    payment2: filter.payment2,
  }

  return (
    // 셸 본문의 좌우·상하 여백을 상쇄해 앱 바와 목록이 화면 폭을 다 쓴다
    <div className="-mx-4 -my-6">
      <AppBar
        variant="stack"
        onBack={goBack}
        title={
          <div className="flex h-11 w-full items-center gap-2 rounded-xl border border-input bg-background pl-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring focus-within:ring-inset">
            <Search className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              autoFocus
              aria-label="거래 검색"
              value={filter.query}
              onChange={(event) => search.setQuery(event.target.value)}
              placeholder="내역, 메모, 카테고리"
              enterKeyHint="search"
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base font-normal outline-hidden placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            {filter.query ? (
              <IconButton
                label="검색어 지우기"
                className="h-11 w-11"
                onClick={() => {
                  search.setQuery('')
                  inputRef.current?.focus()
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            ) : null}
          </div>
        }
        actions={
          <IconButton
            label={
              search.activeFilterCount > 0 ? `필터 ${search.activeFilterCount}개 적용` : '필터'
            }
            onClick={() => setFilterOpen(true)}
          >
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            {search.activeFilterCount > 0 ? (
              <span className="absolute top-1.5 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {search.activeFilterCount}
              </span>
            ) : null}
          </IconButton>
        }
      />

      <div className="pb-8">
        <div className="-mx-0 flex gap-2 overflow-x-auto px-4 py-2">
          {PERIODS.map((item) => (
            <ChoiceChip
              key={item.kind}
              selected={period.kind === item.kind}
              onClick={() => search.setPeriodKind(item.kind)}
            >
              {item.label}
            </ChoiceChip>
          ))}
        </div>

        {period.kind === 'custom' ? (
          <div className="px-4 pb-2">
            <div className="grid grid-cols-2 gap-2">
              <TextField
                label="시작 달"
                type="month"
                value={period.startMonth ?? ''}
                onChange={(event) =>
                  search.setCustomRange(event.target.value, period.endMonth ?? '')
                }
              />
              <TextField
                label="끝 달"
                type="month"
                value={period.endMonth ?? ''}
                onChange={(event) =>
                  search.setCustomRange(period.startMonth ?? '', event.target.value)
                }
              />
            </div>
            {search.periodError ? (
              <p role="alert" className="mt-1.5 text-label text-expense">
                {search.periodError}
              </p>
            ) : null}
          </div>
        ) : null}

        {status === 'loading' ? (
          <ListSkeleton rows={5} rowHeight={TRANSACTION_ROW_HEIGHT} />
        ) : status === 'error' ? (
          <ErrorState title="거래를 불러오지 못했어요" onRetry={search.retry} />
        ) : status === 'idle' ? null : !hasCondition ? (
          <EmptyState
            icon={<Search className="h-8 w-8" aria-hidden="true" />}
            title="무엇을 찾을까요?"
            description="내역, 메모, 카테고리, 결제수단으로 찾을 수 있어요. 필터로 종류·카테고리를 좁혀도 돼요."
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon={<Search className="h-8 w-8" aria-hidden="true" />}
            title={
              filter.query.trim()
                ? `'${filter.query.trim()}'와 맞는 거래가 없어요`
                : '맞는 거래가 없어요'
            }
            description="기간을 늘리거나 필터를 지워 보세요."
            action={
              <Button variant="outline" size="sm" onClick={search.clearAll}>
                필터 지우기
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex items-baseline justify-between px-4 py-2 text-label text-muted-foreground">
              <span>
                {ledger?.name ?? ''} · 결과 {totals.count}건
              </span>
              <span className="tabular-nums">
                {totals.expense > 0 ? `지출 −${formatWon(totals.expense)}` : ''}
                {totals.income > 0 && totals.expense > 0 ? ' · ' : ''}
                {totals.income > 0 ? (
                  <span className="text-income">수입 +{formatWon(totals.income)}</span>
                ) : null}
              </span>
            </div>
            <div className="px-4">
              <TransactionList
                transactions={results}
                swipeable={false}
                nameOf={(members?.length ?? 0) > 1 ? nameOf : undefined}
                withDate
                withSubcategory
                highlight={filter.query}
                onOpen={open}
              />
            </div>
          </>
        )}
      </div>

      <FilterSheet
        open={filterOpen}
        ledgerId={ledgerId}
        value={sheetValue}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          search.setSheetFilter(next)
          setFilterOpen(false)
        }}
      />
    </div>
  )
}
