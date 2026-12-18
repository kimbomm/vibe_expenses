import { useState, type ReactNode } from 'react'
import { Pencil, Trash2, X } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { Drawer } from '@vibe/ui-desktop/drawer'
import { showToast } from '@vibe/ui-desktop/toast'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { formatDateString } from '@vibe/core/lib/utils/format'
import type { Asset } from '@vibe/core/types'
import { DebtBadge } from '../../../../shared/DebtBadge'
import { formatWon } from '../../../../shared/formatWon'
import { balanceLabelOf } from '../../../asset-create/lib/assetDraft'
import type { VisibleAssetLog } from '../../lib/assetView'

interface AssetDetailProps {
  /** panel: 목록 옆 고정 패널(넓은 화면), drawer: 오른쪽 드로어(좁은 화면) */
  variant: 'panel' | 'drawer'
  ledgerId: string
  /** 없으면 "찾을 수 없어요" */
  asset: Asset | undefined
  liability: boolean
  /** undefined면 아직 불러오는 중 */
  logs: VisibleAssetLog[] | undefined
  canEdit: boolean
  onClose: () => void
  onEdit: (asset: Asset, focusBalance: boolean) => void
  onDeleted: () => void
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-16 shrink-0 text-label text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 text-body-d break-words">{children}</dd>
    </div>
  )
}

function LogList({ logs }: { logs: VisibleAssetLog[] | undefined }) {
  if (!logs) {
    return (
      <div className="space-y-2 mt-2" aria-busy="true" aria-label="변동 내역을 불러오는 중">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded bg-secondary" />
        ))}
      </div>
    )
  }
  if (logs.length === 0) {
    return <p className="mt-2 text-label text-muted-foreground">변동 내역이 없어요</p>
  }
  return (
    <ul className="mt-1 divide-y">
      {logs.map((log) => (
        <li key={log.id} className="py-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-body-d">
              {log.label}
              {log.change ? (
                <span className="tabular-nums">
                  {' · '}
                  {formatWon(log.change.from)} → {formatWon(log.change.to)}
                </span>
              ) : null}
            </span>
            <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
              {formatDateString(log.createdAt, 'yy.MM.dd HH:mm')}
            </span>
          </div>
          {log.note ? (
            <p className="mt-0.5 text-caption break-words text-muted-foreground">{log.note}</p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

/**
 * PC 자산 상세. 잔액·메모·변동 내역을 보여 주고 owner·editor는 수정·삭제한다(viewer는 읽기만).
 * 삭제는 자산과 변동 내역을 모두 지우므로 확인 대화상자를 거친다
 */
export function AssetDetail({
  variant,
  ledgerId,
  asset,
  liability,
  logs,
  canEdit,
  onClose,
  onEdit,
  onDeleted,
}: AssetDetailProps) {
  const nameOf = useLedgerMemberName(ledgerId)
  const deleteAsset = useAssetStore((s) => s.deleteAsset)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const remove = async () => {
    if (!asset) return
    setDeleting(true)
    try {
      await deleteAsset(ledgerId, asset.id)
      setConfirmDelete(false)
      onDeleted()
      showToast('삭제했어요')
    } catch {
      setDeleting(false)
      setConfirmDelete(false)
      showToast('삭제하지 못했어요. 다시 시도해 주세요', { tone: 'error' })
    }
  }

  const title = asset ? asset.name : '자산 상세'

  const body = asset ? (
    <>
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-label text-muted-foreground">
          {asset.category1} · {asset.category2}
        </span>
        {liability ? <DebtBadge /> : null}
      </div>
      <p className="mt-3 text-label text-muted-foreground">{balanceLabelOf(liability)}</p>
      <p className="text-amount-xl font-bold tabular-nums">{formatWon(asset.balance)}</p>

      <dl className="mt-3 divide-y border-t">
        <Meta label="메모">
          {asset.memo ? <span className="whitespace-pre-wrap">{asset.memo}</span> : '없음'}
        </Meta>
        <Meta label="작성">
          {nameOf(asset.createdBy)} · {formatDateString(asset.createdAt, 'M월 d일')}
        </Meta>
        <Meta label="최근 변경">{formatDateString(asset.updatedAt, 'M월 d일')}</Meta>
      </dl>

      <h3 className="mt-4 text-body-m font-medium">변동 내역</h3>
      <LogList logs={logs} />
    </>
  ) : (
    <div className="py-6 text-center">
      <p className="text-body-d font-medium">해당 자산을 찾을 수 없어요</p>
      <p className="mt-1 text-label text-muted-foreground">삭제됐거나 주소가 맞지 않아요.</p>
      <Button variant="outline" className="mt-4" onClick={onClose} data-autofocus="">
        목록으로
      </Button>
    </div>
  )

  const actions =
    asset && canEdit ? (
      <>
        <Button
          variant="ghost"
          className="mr-auto text-expense hover:text-expense"
          onClick={() => setConfirmDelete(true)}
          disabled={deleting}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          삭제
        </Button>
        <Button variant="outline" onClick={() => onEdit(asset, true)} disabled={deleting}>
          잔액 수정
        </Button>
        <Button onClick={() => onEdit(asset, false)} disabled={deleting}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          수정
        </Button>
      </>
    ) : null

  const confirm = asset ? (
    <ConfirmDialog
      open={confirmDelete}
      onOpenChange={setConfirmDelete}
      title={`'${asset.name}'을(를) 삭제할까요?`}
      description="자산과 변동 내역이 모두 지워지고 되돌릴 수 없어요."
      confirmLabel="삭제"
      destructive
      loading={deleting}
      onConfirm={() => void remove()}
    />
  ) : null

  if (variant === 'drawer') {
    return (
      <>
        <Drawer
          open
          onOpenChange={(open) => {
            if (!open) onClose()
          }}
          title={title}
          dismissible={!deleting}
          footer={actions}
        >
          {body}
        </Drawer>
        {confirm}
      </>
    )
  }

  return (
    <>
      <aside
        aria-label="자산 상세"
        className="sticky top-0 flex max-h-[calc(100vh-9rem)] w-[340px] shrink-0 flex-col self-start overflow-hidden rounded-xl border bg-card text-card-foreground"
      >
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b pr-2 pl-5">
          <h2 className="min-w-0 truncate text-body-m font-bold">{title}</h2>
          <Button variant="ghost" size="icon" aria-label="상세 닫기" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{body}</div>
        {actions ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3">
            {actions}
          </div>
        ) : null}
      </aside>
      {confirm}
    </>
  )
}
