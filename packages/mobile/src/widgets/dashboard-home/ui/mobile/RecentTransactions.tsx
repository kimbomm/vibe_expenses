import { ChevronRight } from 'lucide-react'
import { format, isToday, isYesterday } from 'date-fns'
import { ko } from 'date-fns/locale'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import type { Transaction } from '@vibe/core/types'
import { formatSignedWon } from '../../../../shared/formatWon'
import { firstGrapheme } from '@vibe/core/lib/utils/firstGrapheme'

/** 행 높이. 스켈레톤과 같아야 로딩 전후 높이가 변하지 않는다 */
const ROW_HEIGHT = 64
const ROW_COUNT = 3

function dateLabel(date: Date): string {
  if (isToday(date)) return '오늘'
  if (isYesterday(date)) return '어제'
  return format(date, 'M월 d일', { locale: ko })
}

interface RecentTransactionsProps {
  loading: boolean
  transactions: Transaction[]
  nameOf: (userId: string) => string
  /** 행을 누르면 거래 상세 시트를 연다 */
  onOpen: (transaction: Transaction) => void
  onSeeAll: () => void
}

/** 최근 거래 3건. 스와이프 없이 탭하면 상세 시트가 열린다 */
export function RecentTransactions({
  loading,
  transactions,
  nameOf,
  onOpen,
  onSeeAll,
}: RecentTransactionsProps) {
  return (
    <section aria-labelledby="home-recent" className="mt-5">
      <div className="flex items-center justify-between">
        <h2 id="home-recent" className="text-title font-bold">
          최근 거래
        </h2>
        <button
          type="button"
          onClick={onSeeAll}
          className="-mr-2 inline-flex h-touch-min items-center gap-0.5 rounded-lg px-2 text-body-d font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          전체 보기
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div style={{ minHeight: ROW_HEIGHT * ROW_COUNT }}>
        {loading ? (
          <ListSkeleton rows={ROW_COUNT} rowHeight={ROW_HEIGHT} />
        ) : (
          <ul className="divide-y">
            {transactions.map((tx) => {
              const color = getCategoryColor(tx.category1)
              const payment = tx.type === 'expense' ? tx.paymentMethod2 || tx.paymentMethod1 : ''
              const meta = [tx.category1, payment, dateLabel(tx.date), nameOf(tx.createdBy)]
                .filter(Boolean)
                .join(' · ')
              return (
                <li key={tx.id} style={{ height: ROW_HEIGHT }}>
                  <button
                    type="button"
                    onClick={() => onOpen(tx)}
                    className="flex h-full w-full items-center gap-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-10 w-10 flex-none place-items-center rounded-full text-body-d font-bold"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${color.cssVar} 20%, transparent)`,
                      }}
                    >
                      {firstGrapheme(tx.category1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-m font-medium">
                        {getTransactionTitle(tx)}
                      </span>
                      <span className="block truncate text-caption text-muted-foreground">
                        {meta}
                      </span>
                    </span>
                    <span
                      className={
                        tx.type === 'income'
                          ? 'flex-none text-body-m font-bold text-income tabular-nums'
                          : 'flex-none text-body-m font-bold tabular-nums'
                      }
                    >
                      {formatSignedWon(tx.type === 'income' ? tx.amount : -tx.amount)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
