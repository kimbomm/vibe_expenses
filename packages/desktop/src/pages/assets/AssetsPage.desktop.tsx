import { useCallback, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Download, Eye, Plus } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useAssetList } from '@vibe/core/hooks/useAssetList'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { cn } from '@vibe/core/lib/utils'
import { ExportAssetModalDesktop as ExportAssetModal } from '../../features/asset-export/ui/desktop/ExportAssetModalDesktop'
import { openAssetForm } from '../../features/asset-create/model/assetFormStore'
import { AssetFormHost } from '../../features/asset-create/ui/desktop/AssetFormHost'
import { AssetDetail } from '../../features/asset-detail/ui/desktop/AssetDetail'
import { formatWon } from '../../shared/formatWon'
import { WIDE_QUERY, useMediaQuery } from '../../shared/useMediaQuery'
import { AssetTable, AssetTableSkeleton } from '../../widgets/asset-table/ui/AssetTable.desktop'

/** 상세를 여는 주소 파라미터. 선택은 같은 화면 안의 상태라 행을 눌러도 화면이 다시 만들어지지 않는다 */
export const SELECTED_ASSET_PARAM = 'asset'

const CARD = 'rounded-xl border bg-card p-5 text-card-foreground'
const LABEL = 'h-[18px] text-label text-muted-foreground'
const AMOUNT = 'mt-1 h-8 truncate text-[22px] leading-8 font-bold tabular-nums xl:text-[24px]'

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.getAttribute('role') === 'textbox'
  )
}

export function AssetsPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [exportOpen, setExportOpen] = useState(false)
  const wide = useMediaQuery(WIDE_QUERY)

  const { canEdit, isViewer } = useLedgerPermission(ledgerId)
  const encryptionKey = useLedgerStore((s) =>
    ledgerId ? s.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )

  const { status, groups, summary, retry } = useAssetList(ledgerId)
  const fetchCategories = useCategoryStore((s) => s.fetchCategories)

  // 카테고리(부채 판별·그룹 순서)는 10분 캐시. 자산은 useAssetList가 10분 캐시로 읽는다
  useEffect(() => {
    if (!ledgerId || !encryptionKey) return
    void fetchCategories(ledgerId)
  }, [ledgerId, encryptionKey, fetchCategories])

  const selectedId = searchParams.get(SELECTED_ASSET_PARAM)

  const select = useCallback(
    (assetId: string | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (assetId) next.set(SELECTED_ASSET_PARAM, assetId)
          else next.delete(SELECTED_ASSET_PARAM)
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const addAsset = useCallback(() => {
    if (!ledgerId || !canEdit) return
    openAssetForm({ ledgerId, onSaved: (id) => select(id) })
  }, [ledgerId, canEdit, select])

  // 자산 화면의 `N`은 거래가 아니라 자산 추가다. 전역 단축키보다 먼저 받아(캡처) 전역 동작을 막는다
  useEffect(() => {
    if (!canEdit) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'n' && event.key !== 'N') return
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      event.preventDefault()
      event.stopPropagation()
      addAsset()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [canEdit, addAsset])

  if (!ledgerId) return null

  const loaded = status === 'ready'
  const failed = status === 'error'
  const showDetail = !!selectedId && loaded

  const detail = showDetail ? (
    <AssetDetail
      variant={wide ? 'panel' : 'drawer'}
      ledgerId={ledgerId}
      assetId={selectedId}
      canEdit={canEdit}
      onClose={() => select(null)}
      onEdit={(asset, focusBalance) => openAssetForm({ ledgerId, asset, focusBalance })}
      onDeleted={() => select(null)}
    />
  ) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-row flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">자산</h1>
        <span className="flex-1" />
        <Button variant="outline" onClick={() => setExportOpen(true)}>
          <Download className="h-4 w-4" aria-hidden="true" />
          내보내기
        </Button>
        {canEdit ? (
          <Button onClick={addAsset}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            자산 추가
            <Kbd className="border-white/40 bg-transparent text-primary-foreground">N</Kbd>
          </Button>
        ) : null}
      </div>

      {isViewer ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-warning-soft px-4 py-3 text-label font-medium text-warning"
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          보기 전용 가계부예요. 자산을 추가하거나 고칠 수 없어요.
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-4">
        <div className={CARD}>
          <div className={LABEL}>총 자산</div>
          <div className={AMOUNT}>{loaded ? formatWon(summary.assets) : ' '}</div>
        </div>
        <div className={CARD}>
          <div className={LABEL}>총 부채</div>
          <div className={AMOUNT}>{loaded ? formatWon(summary.liabilities) : ' '}</div>
        </div>
        <div className={cn(CARD, 'border-transparent bg-hero text-white')}>
          <div className={cn(LABEL, 'text-white/80')}>순자산</div>
          <div className={AMOUNT}>
            {loaded ? formatWon(summary.net, summary.net < 0 ? '−' : undefined) : ' '}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-card">
          {failed ? (
            <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
              <p className="text-body-d font-medium">자산을 불러오지 못했어요</p>
              <Button variant="outline" onClick={() => retry()}>
                다시 시도
              </Button>
            </div>
          ) : !loaded ? (
            <AssetTableSkeleton />
          ) : summary.count === 0 ? (
            <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
              <p className="text-body-d font-medium">등록한 자산이 없어요</p>
              {canEdit ? (
                <Button onClick={addAsset}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  자산 추가
                </Button>
              ) : null}
            </div>
          ) : (
            <AssetTable groups={groups} selectedId={selectedId} onOpen={(a) => select(a.id)} />
          )}
        </div>
        {wide ? detail : null}
      </div>
      {wide ? null : detail}

      <ExportAssetModal open={exportOpen} onOpenChange={setExportOpen} ledgerId={ledgerId} />
      <AssetFormHost />
    </div>
  )
}
