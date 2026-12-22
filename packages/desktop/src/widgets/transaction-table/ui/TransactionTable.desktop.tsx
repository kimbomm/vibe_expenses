import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { cn } from '@vibe/core/lib/utils'
import { formatDateString } from '@vibe/core/lib/utils/format'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import type { Transaction } from '@vibe/core/types'
import { splitByQuery } from '@vibe/core/features/transaction-search/lib/filterTransactions'
import { formatWon } from '../../../shared/formatWon'
import { firstGrapheme } from '@vibe/core/lib/utils/firstGrapheme'
import { COLUMN_WIDTH, resolveCompactLayout } from '../lib/tableLayout'

/** 검색어와 맞는 글자를 강조한다. 텍스트 조각으로만 그려 `<b>` 같은 입력이 HTML로 해석되지 않는다 */
function Highlighted({ text, query }: { text: string; query?: string }) {
  if (!query?.trim()) return <>{text}</>
  return (
    <>
      {splitByQuery(text, query).map((part, i) =>
        part.match ? (
          <mark
            key={i}
            className="rounded-sm bg-primary/25 text-foreground underline decoration-primary decoration-2 underline-offset-2"
          >
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  )
}

interface TransactionTableProps {
  transactions: Transaction[]
  /** compact: 달력과 나란히 둔 좁은 표(결제수단·작성자 이름 열 숨김). full: 전체 폭 */
  density: 'compact' | 'full'
  /** 월 전체·검색 결과처럼 여러 날이 섞일 때 날짜 열을 보인다 */
  showDate: boolean
  /** 작성자 아바타 열과 작성자 이름 열은 공유 가계부(멤버 2명 이상)에서만 보인다 */
  showAuthor: boolean
  canEdit: boolean
  nameOf: (userId: string | undefined | null) => string
  onOpen: (transaction: Transaction) => void
  onEdit: (transaction: Transaction) => void
  onCopy: (transaction: Transaction) => void
  onDelete: (transaction: Transaction) => void
  /** 키보드 포커스·열려 있는 행 표시용 */
  openId?: string | null
  /** 검색어. 있으면 내역·카테고리·결제수단에서 맞는 글자를 강조한다 */
  highlight?: string
}

const TH =
  'h-9 px-3 text-left text-caption font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4'
const TD = 'h-11 px-3 first:pl-4 last:pr-4 overflow-hidden text-ellipsis whitespace-nowrap'

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-caption font-medium text-primary-ink"
    >
      {firstGrapheme(name)}
    </span>
  )
}

/**
 * PC 거래 표. 모든 셀은 한 줄(nowrap)이고 넘치면 말줄임(title로 전체 값). 금액은 오른쪽 정렬 tabular-nums.
 * 행을 누르면 상세, 행에 마우스를 올리거나 포커스하면 수정·복사·삭제가 나타나고
 * 포커스한 행에서 E 수정 · D 복사 · ⌫ 삭제 · Enter 상세 · ↑↓ 이동이 된다(owner·editor만 동작).
 */
export function TransactionTable({
  transactions,
  density,
  showDate,
  showAuthor: showAuthorProp,
  canEdit,
  nameOf,
  onOpen,
  onEdit,
  onCopy,
  onDelete,
  openId,
  highlight,
}: TransactionTableProps) {
  const full = density === 'full'
  // 패널 폭이 좁으면(1200~1400px 노트북의 달력 옆 패널) 카테고리를 내역 아래 둘째 줄로 내린다
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const layout = full
    ? { stackCategory: false, hideAuthor: false }
    : resolveCompactLayout({ width, showDate, showAuthor: showAuthorProp, canEdit })
  const showAuthor = showAuthorProp && !layout.hideAuthor
  const stack = layout.stackCategory
  // 좁은 표(compact)는 동작 열이 88px라 아이콘 버튼을 28px로 줄인다
  const compactButton = full ? undefined : 'h-7 w-7'
  const bodyRef = useRef<HTMLTableSectionElement>(null)

  const moveFocus = (current: HTMLElement, step: 1 | -1) => {
    const rows = Array.from(bodyRef.current?.querySelectorAll<HTMLElement>('tr[data-row]') ?? [])
    rows[rows.indexOf(current) + step]?.focus()
  }

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, tx: Transaction) => {
    // 행 안의 버튼에서 누른 키는 버튼이 처리한다
    if (event.target !== event.currentTarget) return
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key
    if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      onOpen(tx)
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      moveFocus(event.currentTarget, key === 'ArrowDown' ? 1 : -1)
    } else if (canEdit && (key === 'e' || key === 'E')) {
      event.preventDefault()
      onEdit(tx)
    } else if (canEdit && (key === 'd' || key === 'D')) {
      event.preventDefault()
      onCopy(tx)
    } else if (canEdit && (key === 'Backspace' || key === 'Delete')) {
      event.preventDefault()
      onDelete(tx)
    }
  }

  return (
    <div ref={wrapRef}>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">거래 목록</caption>
        <colgroup>
          {showAuthor ? <col style={{ width: COLUMN_WIDTH.author }} /> : null}
          {showDate ? <col style={{ width: COLUMN_WIDTH.date }} /> : null}
          <col />
          {/* 카테고리는 `대분류 · 소분류`가 한 줄에 다 보이도록 176px. 좁으면 내역 아래로 내린다 */}
          {stack ? null : <col style={{ width: COLUMN_WIDTH.category }} />}
          {full ? <col className="w-32" /> : null}
          {full && showAuthor ? <col className="w-28" /> : null}
          <col style={{ width: COLUMN_WIDTH.amount }} />
          <col
            style={{
              width: canEdit
                ? full
                  ? COLUMN_WIDTH.actionsFull
                  : COLUMN_WIDTH.actionsCompact
                : COLUMN_WIDTH.actionsNone,
            }}
          />
        </colgroup>
        <thead>
          <tr className="border-y bg-secondary/60">
            {showAuthor ? (
              <th scope="col" className={TH}>
                <span className="sr-only">작성</span>
              </th>
            ) : null}
            {showDate ? (
              <th scope="col" className={TH}>
                날짜
              </th>
            ) : null}
            <th scope="col" className={TH}>
              내역
            </th>
            {stack ? null : (
              <th scope="col" className={TH}>
                카테고리
              </th>
            )}
            {full ? (
              <th scope="col" className={TH}>
                결제수단
              </th>
            ) : null}
            {full && showAuthor ? (
              <th scope="col" className={TH}>
                작성자
              </th>
            ) : null}
            <th scope="col" className={cn(TH, 'text-right')}>
              금액
            </th>
            <th scope="col" className={TH}>
              <span className="sr-only">동작</span>
            </th>
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {transactions.map((tx) => {
            const title = getTransactionTitle(tx)
            const category = `${tx.category1} · ${tx.category2}`
            const payment = [tx.paymentMethod1, tx.paymentMethod2].filter(Boolean).join(' · ')
            const author = nameOf(tx.createdBy)
            const income = tx.type === 'income'
            return (
              <tr
                key={tx.id}
                data-row=""
                tabIndex={0}
                aria-label={`${title}, ${formatWon(tx.amount, income ? '+' : '−')}`}
                aria-selected={openId === tx.id}
                onClick={() => onOpen(tx)}
                onKeyDown={(event) => onRowKeyDown(event, tx)}
                className={cn(
                  'group cursor-pointer border-b outline-hidden hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  openId === tx.id && 'bg-primary/10'
                )}
              >
                {showAuthor ? (
                  <td className={cn(TD, 'text-center')} title={author}>
                    <Avatar name={author} />
                  </td>
                ) : null}
                {showDate ? (
                  <td className={cn(TD, 'text-label text-muted-foreground tabular-nums')}>
                    {formatDateString(tx.date, 'MM.dd')}
                  </td>
                ) : null}
                <td
                  className={cn(TD, 'text-body-d', stack && 'h-14')}
                  title={stack ? `${title} · ${category}` : title}
                >
                  <Highlighted text={title} query={highlight} />
                  {stack ? (
                    <span className="block truncate text-caption text-muted-foreground">
                      <Highlighted text={category} query={highlight} />
                    </span>
                  ) : null}
                </td>
                {stack ? null : (
                  <td className={cn(TD, 'text-label text-muted-foreground')} title={category}>
                    <Highlighted text={category} query={highlight} />
                  </td>
                )}
                {full ? (
                  <td className={cn(TD, 'text-label text-muted-foreground')} title={payment}>
                    {payment ? <Highlighted text={payment} query={highlight} /> : '—'}
                  </td>
                ) : null}
                {full && showAuthor ? (
                  <td className={cn(TD, 'text-label text-muted-foreground')} title={author}>
                    {author}
                  </td>
                ) : null}
                <td
                  className={cn(TD, 'text-right text-body-d tabular-nums', income && 'text-income')}
                >
                  {formatWon(tx.amount, income ? '+' : '−')}
                </td>
                <td className={cn(TD, 'px-1 first:pl-1 last:pr-1')}>
                  {canEdit ? (
                    <div
                      className="flex justify-end opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="icon"
                        className={compactButton}
                        aria-label={`${title} 수정`}
                        title="수정 (E)"
                        onClick={() => onEdit(tx)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={compactButton}
                        aria-label={`${title} 복사`}
                        title="복사 (D)"
                        onClick={() => onCopy(tx)}
                      >
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${title} 삭제`}
                        title="삭제 (⌫)"
                        className={cn('text-expense hover:text-expense', compactButton)}
                        onClick={() => onDelete(tx)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** 표와 같은 높이의 로딩 행(레이아웃이 밀리지 않게) */
export function TransactionTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="거래를 불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-11 items-center gap-3 border-b px-4">
          <div className="h-5 w-5 animate-pulse rounded-full bg-secondary" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-secondary" />
          <div className="ml-auto h-4 w-20 animate-pulse rounded bg-secondary" />
        </div>
      ))}
    </div>
  )
}
