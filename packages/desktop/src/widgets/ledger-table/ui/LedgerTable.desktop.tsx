import { useRef, type KeyboardEvent } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { cn } from '@vibe/core/lib/utils'
import { formatDateString } from '@vibe/core/lib/utils/format'
import type { LedgerListItem } from '@vibe/core/features/ledger-manage/model/useLedgerManage'
import { RoleBadge } from '../../../shared/RoleBadge'

interface LedgerTableProps {
  items: LedgerListItem[]
  selectedId: string | null
  onOpen: (item: LedgerListItem) => void
  onEdit: (item: LedgerListItem) => void
  onGoHome: (item: LedgerListItem) => void
}

const TH =
  'h-9 px-3 text-left text-caption font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4'
const TD = 'h-12 px-3 first:pl-4 last:pr-4 overflow-hidden text-ellipsis whitespace-nowrap'

/**
 * PC1 가계부 관리 표. 이름("현재" 배지) / 내 권한 / 멤버 / 최근 수정 / 동작.
 * 행을 누르거나 Enter로 열면 오른쪽 드로어(owner는 수정, 나머지는 읽기 전용). ↑↓로 행을 옮긴다.
 * 모든 셀은 한 줄이고 넘치면 말줄임(title로 전체 값)
 */
export function LedgerTable({ items, selectedId, onOpen, onEdit, onGoHome }: LedgerTableProps) {
  const bodyRef = useRef<HTMLTableSectionElement>(null)

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, item: LedgerListItem) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(item)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const rows = Array.from(bodyRef.current?.querySelectorAll<HTMLElement>('tr[data-row]') ?? [])
      rows[rows.indexOf(event.currentTarget) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
    }
  }

  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">가계부 목록</caption>
      <colgroup>
        <col />
        <col className="w-28" />
        <col className="w-20" />
        <col className="w-28" />
        <col className="w-44" />
      </colgroup>
      <thead>
        <tr className="border-b bg-secondary/60">
          <th scope="col" className={TH}>
            이름
          </th>
          <th scope="col" className={TH}>
            내 권한
          </th>
          <th scope="col" className={TH}>
            멤버
          </th>
          <th scope="col" className={TH}>
            최근 수정
          </th>
          <th scope="col" className={cn(TH, 'text-right')}>
            동작
          </th>
        </tr>
      </thead>
      <tbody ref={bodyRef}>
        {items.map((item) => (
          <tr
            key={item.id}
            data-row=""
            data-ledger-id={item.id}
            tabIndex={0}
            aria-selected={selectedId === item.id}
            aria-label={`${item.name}${item.isCurrent ? ', 현재 가계부' : ''}`}
            onClick={() => onOpen(item)}
            onKeyDown={(event) => onRowKeyDown(event, item)}
            className={cn(
              'cursor-pointer border-b outline-hidden last:border-b-0 hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              selectedId === item.id && 'bg-primary/10'
            )}
          >
            <td className={cn(TD, 'text-body-d')} title={item.name}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate font-medium">{item.name}</span>
                {item.isCurrent ? (
                  <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-primary/10 px-2 text-caption font-medium text-primary-ink">
                    현재
                  </span>
                ) : null}
              </span>
            </td>
            <td className={TD}>
              <RoleBadge role={item.myRole} />
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground tabular-nums')}>
              {item.memberCount}명
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground tabular-nums')}>
              {formatDateString(item.updatedAt, 'yyyy.MM.dd')}
            </td>
            <td className={cn(TD, 'text-right')}>
              <span className="inline-flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(event) => {
                    event.stopPropagation()
                    onGoHome(item)
                  }}
                  aria-label={`${item.name} 열기`}
                >
                  열기
                </Button>
                {item.canManage ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(event) => {
                      event.stopPropagation()
                      onEdit(item)
                    }}
                    aria-label={`${item.name} 수정`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    수정
                  </Button>
                ) : null}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function LedgerTableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="가계부를 불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-3 border-b px-4 last:border-b-0">
          <div className="h-4 w-1/3 animate-pulse rounded bg-secondary" />
          <div className="ml-auto h-4 w-24 animate-pulse rounded bg-secondary" />
        </div>
      ))}
    </div>
  )
}
