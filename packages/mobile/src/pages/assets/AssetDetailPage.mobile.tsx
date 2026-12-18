import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { MoreVertical, Pencil, SearchX, Trash2, Wallet } from 'lucide-react'
import { AppBar } from '@vibe/ui-mobile/AppBar'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { RecordMeta } from '@vibe/ui-mobile/RecordMeta'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import type { AssetHistoryItem } from '@vibe/core/entities/asset/lib/assetHistory'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { assetBalanceLabel } from '@vibe/core/features/asset-create/lib/assetDraft'
import { useAssetDetail } from '@vibe/core/features/asset-detail/model/useAssetDetail'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { formatWon } from '../../shared/formatWon'
import { useAssetSheet } from '../../features/asset-create/model/useAssetSheet'
import { useGoBack } from '../../widgets/layout/main-layout/model/useGoBack'
import { LiabilityBadge } from '../../widgets/asset-list/ui/mobile/AssetRow'

/** 처음 보이는 변동 내역 개수. 나머지는 "전체 보기"로 펼친다 */
const HISTORY_PREVIEW = 5

/**
 * 모바일 자산 상세(쌓이는 화면, 자기 앱 바). 잔액·메모·변동 내역을 보이고
 * editor 이상은 [잔액 수정]과 더보기(자산 정보 수정·삭제)가 있다. 삭제는 항상 확인 시트를 거친다.
 * 읽기: 자산은 목록 캐시를 쓰고, 변동 내역은 처음 열 때 가계부의 로그 문서 수만큼 1회(재진입 0).
 */
export function AssetDetailPageMobile() {
  const { ledgerId, assetId } = useParams<{ ledgerId: string; assetId: string }>()
  return ledgerId && assetId ? (
    <AssetDetailScreen key={`${ledgerId}/${assetId}`} ledgerId={ledgerId} assetId={assetId} />
  ) : null
}

function AssetDetailScreen({ ledgerId, assetId }: { ledgerId: string; assetId: string }) {
  const navigate = useNavigate()
  const goBack = useGoBack(ledgerId)
  const { canEdit } = useLedgerPermission(ledgerId)
  const nameOf = useLedgerMemberName(ledgerId)
  const deleteAsset = useAssetStore((state) => state.deleteAsset)
  const openEdit = useAssetSheet((state) => state.openEdit)
  const detail = useAssetDetail(ledgerId, assetId)
  const { status, asset, displayName, nameReadable, displayMemo, isLiability, history } = detail

  const [menuOpen, setMenuOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const title = asset ? displayName : '자산'
  const goToList = () => navigate(ROUTES.assets({ ledgerId }), { replace: true })

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteAsset(ledgerId, assetId)
      showToast('삭제했어요')
      setDeleted(true)
      setConfirming(false)
      // 목록에서 들어왔으면 한 단계 뒤로(목록은 이미 캐시에서 갱신됨), 주소로 바로 왔으면 목록으로
      const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
      if (idx > 0) navigate(-1)
      else goToList()
    } catch {
      setDeleting(false)
      showToast('삭제하지 못했어요. 다시 시도해 주세요.')
    }
  }

  const visibleHistory = showAll ? history : history.slice(0, HISTORY_PREVIEW)

  return (
    // 셸 본문의 좌우·상하 여백을 상쇄해 앱 바가 화면 폭을 다 쓴다
    <div className="-mx-4 -my-6">
      <AppBar
        variant="stack"
        title={title}
        onBack={goBack}
        actions={
          canEdit && asset && !deleted ? (
            <IconButton label="더보기" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          ) : undefined
        }
      />

      {status === 'error' ? (
        <ErrorState title="자산을 불러오지 못했어요" onRetry={detail.retry} />
      ) : status === 'notFound' && !deleted ? (
        <EmptyState
          icon={<SearchX className="h-8 w-8" aria-hidden="true" />}
          title="해당 자산을 찾을 수 없어요"
          description="삭제됐거나 주소가 바뀌었을 수 있어요."
          action={<Button onClick={goToList}>목록으로</Button>}
        />
      ) : status === 'loading' || !asset || deleted ? (
        <div role="status" aria-label="불러오는 중" className="px-4 pt-4 motion-safe:animate-pulse">
          <div className="h-4 w-28 rounded-md bg-muted" />
          <div className="mt-3 h-10 w-52 rounded-md bg-muted" />
          <div className="mt-6 h-12 rounded-xl bg-muted" />
        </div>
      ) : (
        <div className="px-4 pt-4 pb-8">
          <p className="flex items-center gap-1.5 text-label text-muted-foreground">
            <span className="truncate">
              {asset.category1} · {asset.category2}
            </span>
            {isLiability ? <LiabilityBadge /> : null}
          </p>
          <p className="mt-2 text-label text-muted-foreground">{assetBalanceLabel(isLiability)}</p>
          <p className="text-amount-xl font-bold tabular-nums">{formatWon(asset.balance)}</p>
          {displayMemo ? (
            <p className="mt-2 text-body-d break-words whitespace-pre-line text-muted-foreground">
              {displayMemo}
            </p>
          ) : null}
          {canEdit ? (
            <Button
              variant="outline"
              block
              className="mt-4"
              onClick={() => openEdit(ledgerId, asset, { focusBalance: true })}
            >
              <Wallet className="h-5 w-5" aria-hidden="true" />
              {isLiability ? '남은 금액 수정' : '잔액 수정'}
            </Button>
          ) : null}
          <RecordMeta
            className="mt-3"
            createdBy={nameOf(asset.createdBy)}
            createdAtLabel={format(asset.createdAt, 'M월 d일')}
          />

          <section aria-label="변동 내역" className="mt-6">
            <div className="flex items-baseline justify-between border-b pb-1.5 text-label">
              <h2 className="font-bold">변동 내역</h2>
              {detail.historyStatus === 'ready' && history.length > 0 ? (
                <span className="text-muted-foreground tabular-nums">{history.length}건</span>
              ) : null}
            </div>
            {detail.historyStatus === 'loading' ? (
              <div aria-hidden="true" className="divide-y motion-safe:animate-pulse">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex h-14 items-center justify-between gap-3">
                    <div className="space-y-2">
                      <div className="h-3.5 w-20 rounded-md bg-muted" />
                      <div className="h-3 w-40 rounded-md bg-muted" />
                    </div>
                    <div className="h-3 w-12 rounded-md bg-muted" />
                  </div>
                ))}
              </div>
            ) : detail.historyStatus === 'error' ? (
              <ErrorState title="변동 내역을 불러오지 못했어요" onRetry={detail.retryHistory} />
            ) : history.length === 0 ? (
              <p className="py-6 text-center text-body-d text-muted-foreground">
                변동 내역이 없어요
              </p>
            ) : (
              <>
                <ul className="divide-y">
                  {visibleHistory.map((item) => (
                    <HistoryRow key={item.id} item={item} />
                  ))}
                </ul>
                {history.length > HISTORY_PREVIEW ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    block
                    aria-expanded={showAll}
                    onClick={() => setShowAll((v) => !v)}
                  >
                    {showAll ? '접기' : `전체 보기 (${history.length}건)`}
                  </Button>
                ) : null}
              </>
            )}
          </section>
        </div>
      )}

      {asset && canEdit ? (
        <>
          <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="자산" kind="info">
            <ul className="-mx-2 -mt-1 pb-2">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    openEdit(ledgerId, asset)
                  }}
                  className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-body-m focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:bg-accent"
                >
                  <Pencil className="h-5 w-5 flex-none" aria-hidden="true" />
                  자산 정보 수정
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    setConfirming(true)
                  }}
                  className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-body-m text-expense focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:bg-accent"
                >
                  <Trash2 className="h-5 w-5 flex-none" aria-hidden="true" />
                  삭제
                </button>
              </li>
            </ul>
          </BottomSheet>
          <ConfirmSheet
            open={confirming}
            onClose={() => setConfirming(false)}
            onConfirm={() => void confirmDelete()}
            title={nameReadable ? `'${displayName}'을(를) 삭제할까요?` : '이 자산을 삭제할까요?'}
            description="자산이 목록과 순자산에서 사라지고 되돌릴 수 없어요."
            confirmLabel="삭제"
            destructive
            loading={deleting}
          />
        </>
      ) : null}
    </div>
  )
}

function HistoryRow({ item }: { item: AssetHistoryItem }) {
  const now = new Date()
  const date = format(
    item.createdAt,
    item.createdAt.getFullYear() === now.getFullYear() ? 'M월 d일' : 'yyyy년 M월 d일'
  )
  let detail: string | undefined
  if (item.from !== undefined && item.to !== undefined) {
    detail = `${formatWon(item.from)} → ${formatWon(item.to)}`
  } else if (item.type === 'created' && item.to !== undefined) {
    detail = `${formatWon(item.to)}으로 시작`
  }
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-body-m font-medium">{item.title}</p>
        {detail ? <p className="text-label text-muted-foreground tabular-nums">{detail}</p> : null}
        {item.note ? (
          <p className="truncate text-label text-muted-foreground">{item.note}</p>
        ) : null}
      </div>
      <span className="flex-none text-label text-muted-foreground tabular-nums">{date}</span>
    </li>
  )
}
