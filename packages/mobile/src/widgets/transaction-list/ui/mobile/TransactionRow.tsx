import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import { splitByQuery } from '@vibe/core/features/transaction-search/lib/filterTransactions'
import type { Transaction } from '@vibe/core/types'
import { formatSignedWon } from '../../../../shared/formatWon'
import { firstGrapheme } from '@vibe/core/lib/utils/firstGrapheme'

/** 행 높이. 스켈레톤·스와이프 버튼 높이와 같아야 한다 */
export const TRANSACTION_ROW_HEIGHT = 64

interface TransactionRowProps {
  transaction: Transaction
  /** 두 번째 줄 글자(카테고리·결제수단·작성자 등). 호출하는 쪽이 화면에 맞게 만든다 */
  meta: string
  /** 있으면 제목에서 검색어와 맞는 부분을 강조한다 */
  highlight?: string
  onOpen: () => void
}

/** 거래 한 행(64px). 제목은 내역, 비었으면 소분류 이름. 수입은 income 색, 지출은 기본 글자색 */
export function TransactionRow({ transaction: tx, meta, highlight, onOpen }: TransactionRowProps) {
  const color = getCategoryColor(tx.category1)
  const title = getTransactionTitle(tx)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full items-center gap-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset"
    >
      <span
        aria-hidden="true"
        className="grid h-10 w-10 flex-none place-items-center rounded-full text-body-d font-bold"
        style={{ backgroundColor: `color-mix(in srgb, ${color.cssVar} 20%, transparent)` }}
      >
        {firstGrapheme(tx.category1)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-m font-medium">
          {highlight
            ? splitByQuery(title, highlight).map((part, i) =>
                part.match ? (
                  <mark key={i} className="rounded-sm bg-primary/20 text-inherit">
                    {part.text}
                  </mark>
                ) : (
                  <span key={i}>{part.text}</span>
                )
              )
            : title}
        </span>
        <span className="block truncate text-caption text-muted-foreground">{meta}</span>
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
  )
}
