import { format } from 'date-fns'
import { cn } from '@vibe/core/lib/utils'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import type { Transaction } from '@vibe/core/types'
import { Button } from '@vibe/ui-desktop/button'
import { formatWon } from '../../../../shared/formatWon'
import { HomeCard, SkeletonBar } from './HomeSection'

interface RecentTransactionsCardProps {
  /** null이면 로딩 */
  transactions: Transaction[] | null
  failed: boolean
  /** 선택한 달이 이번 달인가(빈 상태 문구) */
  isCurrentMonth: boolean
  canEdit: boolean
  nameOf: (userId: string | undefined | null) => string
  onOpenAll: () => void
  onAdd: () => void
  /** 행을 누르면 거래 상세를 연다(viewer도 읽기 전용으로 볼 수 있다) */
  onOpen?: (transaction: Transaction) => void
}

const ROW_COUNT = 3
const ROW_H = 'h-12'
/** 머리 40px + 행 48px × 3 */
const TABLE_MIN_H = 'min-h-[184px]'

const COLS = (
  <colgroup>
    <col className="w-20" />
    <col />
    <col className="hidden w-44 lg:table-column" />
    <col className="hidden w-24 lg:table-column" />
    <col className="w-36" />
  </colgroup>
)

const TH = 'h-10 px-3 text-left text-caption font-medium text-muted-foreground first:pl-5 last:pr-5'
const TD = 'px-3 first:pl-5 last:pr-5'

export function RecentTransactionsCard({
  transactions,
  failed,
  isCurrentMonth,
  canEdit,
  nameOf,
  onOpenAll,
  onAdd,
  onOpen,
}: RecentTransactionsCardProps) {
  return (
    <HomeCard title="최근 거래" action={{ label: '거래 내역으로', onClick: onOpenAll }}>
      <div className={TABLE_MIN_H}>
        {failed ? (
          <div className="flex h-[184px] items-center justify-center text-body-d text-muted-foreground">
            불러오지 못했어요
          </div>
        ) : transactions !== null && transactions.length === 0 ? (
          <div className="flex h-[184px] flex-col items-center justify-center gap-3">
            <p className="text-body-d text-muted-foreground">
              {isCurrentMonth ? '첫 거래를 기록해 보세요' : '이 달에는 거래가 없어요'}
            </p>
            {canEdit ? (
              <Button size="sm" onClick={onAdd}>
                거래 추가
              </Button>
            ) : null}
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse" aria-busy={transactions === null}>
            {COLS}
            <thead>
              <tr className="border-y">
                <th scope="col" className={TH}>
                  날짜
                </th>
                <th scope="col" className={TH}>
                  내역
                </th>
                <th scope="col" className={cn(TH, 'hidden lg:table-cell')}>
                  카테고리
                </th>
                <th scope="col" className={cn(TH, 'hidden lg:table-cell')}>
                  작성
                </th>
                <th scope="col" className={cn(TH, 'text-right')}>
                  금액
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions === null
                ? Array.from({ length: ROW_COUNT }, (_, i) => (
                    <tr key={i} className={cn(ROW_H, 'border-b last:border-b-0')}>
                      <td className={TD}>
                        <SkeletonBar className="h-4 w-10" />
                      </td>
                      <td className={TD}>
                        <SkeletonBar className="h-4 w-32" />
                      </td>
                      <td className={cn(TD, 'hidden lg:table-cell')}>
                        <SkeletonBar className="h-4 w-24" />
                      </td>
                      <td className={cn(TD, 'hidden lg:table-cell')}>
                        <SkeletonBar className="h-4 w-12" />
                      </td>
                      <td className={TD}>
                        <SkeletonBar className="ml-auto h-4 w-24" />
                      </td>
                    </tr>
                  ))
                : transactions.map((t) => (
                    <tr
                      key={t.id}
                      onClick={onOpen ? () => onOpen(t) : undefined}
                      className={cn(
                        ROW_H,
                        'border-b last:border-b-0',
                        onOpen && 'cursor-pointer hover:bg-accent'
                      )}
                    >
                      <td className={cn(TD, 'text-label whitespace-nowrap text-muted-foreground')}>
                        {format(t.date, 'MM.dd')}
                      </td>
                      <td className={cn(TD, 'text-body-d')}>
                        {onOpen ? (
                          <button
                            type="button"
                            className="block max-w-full truncate rounded text-left focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
                          >
                            {getTransactionTitle(t)}
                          </button>
                        ) : (
                          <span className="block truncate">{getTransactionTitle(t)}</span>
                        )}
                      </td>
                      <td
                        className={cn(
                          TD,
                          'hidden truncate text-label whitespace-nowrap text-muted-foreground lg:table-cell'
                        )}
                      >
                        {t.category1} · {t.category2}
                      </td>
                      <td
                        className={cn(
                          TD,
                          'hidden truncate text-label whitespace-nowrap text-muted-foreground lg:table-cell'
                        )}
                      >
                        {nameOf(t.createdBy)}
                      </td>
                      <td
                        className={cn(
                          TD,
                          'text-right text-body-d whitespace-nowrap tabular-nums',
                          t.type === 'income' && 'text-income'
                        )}
                      >
                        {t.type === 'income' ? formatWon(t.amount, '+') : formatWon(t.amount, '−')}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        )}
      </div>
    </HomeCard>
  )
}
