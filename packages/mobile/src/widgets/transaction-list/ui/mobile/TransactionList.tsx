import { useState } from 'react'
import { format } from 'date-fns'
import { ko } from 'date-fns/locale'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import { SwipeRow, type SwipeAction } from '@vibe/ui-mobile/SwipeRow'
import { groupByDay } from '@vibe/core/features/transaction-history/lib/dayGroups'
import { sumTransactions } from '@vibe/core/features/transaction-search/lib/filterTransactions'
import type { Transaction } from '@vibe/core/types'
import { formatWon } from '../../../../shared/formatWon'
import { buildRowMeta } from '../../lib/rowMeta'
import { TRANSACTION_ROW_HEIGHT, TransactionRow } from './TransactionRow'

interface TransactionListProps {
  /** 날짜 내림차순으로 이미 정렬된 거래 */
  transactions: Transaction[]
  /** 밀면 복사·수정·삭제가 열린다. false면 스와이프 없이 탭만(viewer, 검색 결과) */
  swipeable: boolean
  /** 공유 가계부일 때만 작성자 이름을 보인다 */
  nameOf?: (userId: string) => string
  /** 날짜별 머리글을 넣는다(목록 보기). 날짜 상세는 이미 날짜 화면이라 넣지 않는다 */
  groupHeaders?: boolean
  /** 검색 결과처럼 행에 날짜를 보인다 */
  withDate?: boolean
  withSubcategory?: boolean
  highlight?: string
  onOpen: (tx: Transaction) => void
  onEdit?: (tx: Transaction) => void
  onCopy?: (tx: Transaction) => void
  onDelete?: (tx: Transaction) => void
}

/** 거래 행 목록. 스와이프는 한 번에 한 행만 열린다 */
export function TransactionList({
  transactions,
  swipeable,
  nameOf,
  groupHeaders,
  withDate,
  withSubcategory,
  highlight,
  onOpen,
  onEdit,
  onCopy,
  onDelete,
}: TransactionListProps) {
  const [openId, setOpenId] = useState<string | null>(null)

  const renderRow = (tx: Transaction) => {
    const meta = buildRowMeta(tx, {
      authorName: nameOf ? nameOf(tx.createdBy) : undefined,
      withDate,
      withSubcategory,
    })
    const actions: SwipeAction[] = swipeable
      ? [
          {
            key: 'copy',
            label: '복사',
            tone: 'neutral',
            icon: <Copy className="h-4 w-4" aria-hidden="true" />,
            onClick: () => onCopy?.(tx),
          },
          {
            key: 'edit',
            label: '수정',
            tone: 'primary',
            icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
            onClick: () => onEdit?.(tx),
          },
          {
            key: 'delete',
            label: '삭제',
            tone: 'danger',
            icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
            onClick: () => onDelete?.(tx),
          },
        ]
      : []
    return (
      <li key={tx.id}>
        <SwipeRow
          actions={actions}
          enabled={swipeable}
          height={TRANSACTION_ROW_HEIGHT}
          open={openId === tx.id}
          onOpenChange={(next) =>
            setOpenId((current) => (next ? tx.id : current === tx.id ? null : current))
          }
        >
          <TransactionRow
            transaction={tx}
            meta={meta}
            highlight={highlight}
            onOpen={() => onOpen(tx)}
          />
        </SwipeRow>
      </li>
    )
  }

  if (!groupHeaders) return <ul className="divide-y">{transactions.map(renderRow)}</ul>

  return (
    <div>
      {groupByDay(transactions).map((group) => {
        const totals = sumTransactions(group.items)
        return (
          <section key={group.key} aria-label={format(group.date, 'M월 d일 EEEE', { locale: ko })}>
            <div className="flex items-baseline justify-between border-b bg-background pt-3 pb-1.5 text-label text-muted-foreground">
              <span className="font-bold text-foreground">
                {format(group.date, 'M월 d일 (EEE)', { locale: ko })}
              </span>
              <span className="tabular-nums">
                {totals.income > 0 ? (
                  <span className="text-income">수입 {formatWon(totals.income)}</span>
                ) : null}
                {totals.income > 0 && totals.expense > 0 ? ' · ' : ''}
                {totals.expense > 0 ? `지출 ${formatWon(totals.expense)}` : ''}
              </span>
            </div>
            <ul className="divide-y">{group.items.map(renderRow)}</ul>
          </section>
        )
      })}
    </div>
  )
}
