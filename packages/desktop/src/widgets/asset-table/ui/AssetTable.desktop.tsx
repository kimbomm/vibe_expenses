import { useRef, type KeyboardEvent } from 'react'
import { readableAssetText } from '@vibe/core/entities/asset/lib/assetHistory'
import { cn } from '@vibe/core/lib/utils'
import { formatDateString } from '@vibe/core/lib/utils/format'
import type { Asset } from '@vibe/core/types'
import { DebtBadge } from '../../../shared/DebtBadge'
import { formatWon } from '../../../shared/formatWon'
import type { AssetGroup } from '@vibe/core/entities/asset/lib/assetGroups'

interface AssetTableProps {
  groups: AssetGroup[]
  selectedId: string | null
  onOpen: (asset: Asset) => void
}

const UNREADABLE_NAME = '이름을 읽을 수 없어요'

const TH =
  'h-9 px-3 text-left text-caption font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4'
const TD = 'h-11 px-3 first:pl-4 last:pr-4 overflow-hidden text-ellipsis whitespace-nowrap'

/**
 * PC 자산 표. 대분류 그룹 머리글 행(합계) 아래에 자산 행이 온다. 부채 그룹은 맨 아래이고
 * 그룹 머리글·자산 이름 옆에 "부채" 배지가 붙는다. 모든 셀은 한 줄(nowrap)이고 넘치면 말줄임(title로 전체 값).
 * 행에는 버튼이 없다. 행을 누르거나 Enter로 열면 옆 상세 패널에서 수정·삭제한다(↑↓ 이동)
 */
export function AssetTable({ groups, selectedId, onOpen }: AssetTableProps) {
  const bodyRef = useRef<HTMLTableSectionElement>(null)

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, asset: Asset) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(asset)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const rows = Array.from(bodyRef.current?.querySelectorAll<HTMLElement>('tr[data-row]') ?? [])
      rows[rows.indexOf(event.currentTarget) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
    }
  }

  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">자산 목록</caption>
      <colgroup>
        <col />
        <col className="w-40" />
        <col className="w-24" />
        <col className="w-36" />
      </colgroup>
      <thead>
        <tr className="border-b bg-secondary/60">
          <th scope="col" className={TH}>
            자산
          </th>
          <th scope="col" className={TH}>
            종류
          </th>
          <th scope="col" className={TH}>
            최근 변경
          </th>
          <th scope="col" className={cn(TH, 'text-right')}>
            잔액
          </th>
        </tr>
      </thead>
      <tbody ref={bodyRef}>
        {groups.map((group) => (
          <GroupRows
            key={group.category1}
            group={group}
            selectedId={selectedId}
            onOpen={onOpen}
            onRowKeyDown={onRowKeyDown}
          />
        ))}
      </tbody>
    </table>
  )
}

function GroupRows({
  group,
  selectedId,
  onOpen,
  onRowKeyDown,
}: {
  group: AssetGroup
  selectedId: string | null
  onOpen: (asset: Asset) => void
  onRowKeyDown: (event: KeyboardEvent<HTMLTableRowElement>, asset: Asset) => void
}) {
  return (
    <>
      <tr className="border-b bg-secondary/40">
        <th scope="colgroup" colSpan={3} className={cn(TD, 'h-8 text-left text-label font-medium')}>
          <span className="inline-flex max-w-full items-center gap-2 align-middle">
            <span className="min-w-0 truncate" title={group.category1}>
              {group.category1}
            </span>
            {group.isLiability && group.category1 !== '부채' ? <DebtBadge /> : null}
            <span className="shrink-0 font-normal text-muted-foreground">
              {group.items.length}개
            </span>
          </span>
        </th>
        <td
          className={cn(
            TD,
            'h-8 text-right text-label font-medium text-muted-foreground tabular-nums'
          )}
        >
          {formatWon(group.total)}
        </td>
      </tr>
      {group.items.map((asset) => {
        const kind = `${asset.category1} · ${asset.category2}`
        const selected = selectedId === asset.id
        // 복호화에 실패한 이름(암호문)은 화면·aria-label·title 어디에도 내지 않는다
        const name = readableAssetText(asset.name) || UNREADABLE_NAME
        return (
          <tr
            key={asset.id}
            data-row=""
            tabIndex={0}
            aria-label={`${name}, ${group.isLiability ? '남은 금액 ' : ''}${formatWon(asset.balance)}`}
            aria-selected={selected}
            onClick={() => onOpen(asset)}
            onKeyDown={(event) => onRowKeyDown(event, asset)}
            className={cn(
              'cursor-pointer border-b outline-hidden hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              selected && 'bg-primary/10'
            )}
          >
            <td className={cn(TD, 'text-body-d')} title={name}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate">{name}</span>
                {group.isLiability ? <DebtBadge /> : null}
              </span>
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground')} title={kind}>
              {kind}
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground tabular-nums')}>
              {formatDateString(asset.updatedAt, 'M월 d일')}
            </td>
            <td className={cn(TD, 'text-right text-body-d font-medium tabular-nums')}>
              {formatWon(asset.balance)}
            </td>
          </tr>
        )
      })}
    </>
  )
}

export function AssetTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="자산을 불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-11 items-center gap-3 border-b px-4">
          <div className="h-4 w-1/3 animate-pulse rounded bg-secondary" />
          <div className="ml-auto h-4 w-20 animate-pulse rounded bg-secondary" />
        </div>
      ))}
    </div>
  )
}
