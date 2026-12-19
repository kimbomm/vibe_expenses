import { format } from 'date-fns'
import { cn } from '@vibe/core/lib/utils'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import type { Transaction } from '@vibe/core/types'
import { formatWon } from '../../../../shared/formatWon'
import type { Indicators, WeekdayRow } from '../../lib/statistics'
import { CardMessage, SkeletonBar, StatsCard } from './StatsCard'

const ROWS = 5
const ROW_H = 'h-11'

interface TopTransactionsCardProps {
  type: 'expense' | 'income'
  /** null이면 로딩 */
  transactions: Transaction[] | null
  onOpen: (transaction: Transaction) => void
}

export function TopTransactionsCard({ type, transactions, onOpen }: TopTransactionsCardProps) {
  const title = type === 'income' ? 'Top 5 수입' : 'Top 5 지출'
  return (
    <StatsCard title={title}>
      {transactions === null ? (
        <ul className="px-3 pb-4" aria-busy="true">
          {Array.from({ length: ROWS }, (_, i) => (
            <li key={i} className={cn(ROW_H, 'flex items-center gap-3 px-2')}>
              <SkeletonBar className="h-4 w-4" />
              <SkeletonBar className="h-4 flex-1" />
              <SkeletonBar className="h-4 w-20" />
            </li>
          ))}
        </ul>
      ) : transactions.length === 0 ? (
        <CardMessage className="min-h-[220px]">
          {type === 'income' ? '이 달에는 수입이 없어요' : '이 달에는 지출이 없어요'}
        </CardMessage>
      ) : (
        <ol className="min-h-[220px] px-3 pb-4">
          {transactions.map((tx, index) => (
            <li key={tx.id}>
              <button
                type="button"
                onClick={() => onOpen(tx)}
                aria-label={`${index + 1}위 ${getTransactionTitle(tx)} ${formatWon(tx.amount)}, 상세 보기`}
                className={cn(
                  ROW_H,
                  'flex w-full items-center gap-3 rounded-md px-2 text-left hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden'
                )}
              >
                <span className="w-4 shrink-0 text-caption text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-d">{getTransactionTitle(tx)}</span>
                  <span className="block truncate text-caption text-muted-foreground">
                    {tx.category1} · {format(tx.date, 'M월 d일')}
                  </span>
                </span>
                <span
                  className={cn(
                    'w-32 shrink-0 truncate text-right text-label tabular-nums',
                    type === 'income' && 'text-income'
                  )}
                >
                  {formatWon(tx.amount, type === 'income' ? '+' : '−')}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </StatsCard>
  )
}

export function WeekdayCard({ rows }: { rows: WeekdayRow[] | null }) {
  const max = rows ? Math.max(...rows.map((row) => row.total), 0) : 0
  return (
    <StatsCard title="요일별 지출">
      <table className="mx-5 mb-4 table-fixed text-body-d">
        <caption className="sr-only">요일별 지출 건수와 합계</caption>
        <colgroup>
          <col className="w-10" />
          <col />
          <col className="w-14" />
          <col className="w-32" />
        </colgroup>
        <tbody>
          {(rows ?? Array.from({ length: 7 }, () => null)).map((row, index) => (
            <tr key={index} className="h-9">
              {row ? (
                <>
                  <th scope="row" className="text-left font-normal">
                    {row.label}
                  </th>
                  <td className="pr-3" aria-hidden="true">
                    <span className="block h-2 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-chart-1"
                        style={{ width: max > 0 ? `${(row.total / max) * 100}%` : 0 }}
                      />
                    </span>
                  </td>
                  <td className="text-right text-caption text-muted-foreground tabular-nums">
                    {row.count}건
                  </td>
                  <td className="truncate text-right tabular-nums">{formatWon(row.total)}</td>
                </>
              ) : (
                <td colSpan={4}>
                  <SkeletonBar className="h-4 w-full" />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </StatsCard>
  )
}

export function IndicatorsCard({ indicators }: { indicators: Indicators | null }) {
  const rows: { label: string; value: string; note?: string; income?: boolean }[] = indicators
    ? [
        { label: '건당 평균 지출', value: formatWon(Math.round(indicators.expense.average)) },
        {
          label: '최대 지출',
          value: formatWon(indicators.expense.max),
          note: indicators.expense.maxDate ? format(indicators.expense.maxDate, 'M월 d일') : '',
        },
        {
          label: '건당 평균 수입',
          value: formatWon(Math.round(indicators.income.average)),
          income: true,
        },
        {
          label: '최대 수입',
          value: formatWon(indicators.income.max),
          note: indicators.income.maxDate ? format(indicators.income.maxDate, 'M월 d일') : '',
          income: true,
        },
      ]
    : []
  return (
    <StatsCard title="통계 지표">
      <dl className="px-5 pb-4">
        {indicators
          ? rows.map((row) => (
              <div
                key={row.label}
                className="flex h-9 items-center justify-between gap-3 text-body-d"
              >
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="flex items-baseline gap-2 tabular-nums">
                  {row.note ? (
                    <span className="text-caption text-muted-foreground">{row.note}</span>
                  ) : null}
                  <span className={cn(row.income && 'text-income')}>{row.value}</span>
                </dd>
              </div>
            ))
          : Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex h-9 items-center">
                <SkeletonBar className="h-4 w-full" />
              </div>
            ))}
      </dl>
    </StatsCard>
  )
}
