import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Wallet } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { Fab } from '@vibe/ui-mobile/Fab'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { ROUTES } from '@vibe/core/config/routes'
import { useAssetList } from '@vibe/core/hooks/useAssetList'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import type { Asset } from '@vibe/core/types'
import { useAssetSheet } from '../../features/asset-create/model/useAssetSheet'
import { ASSET_ROW_HEIGHT } from '../../widgets/asset-list/ui/mobile/AssetRow'
import { AssetList } from '../../widgets/asset-list/ui/mobile/AssetList'
import { AssetSummaryCard } from '../../widgets/asset-list/ui/mobile/AssetSummaryCard'

/**
 * 모바일 자산 탭: 순자산 요약 + 그룹별 목록. 행을 누르면 상세, 왼쪽으로 밀면 "수정" 하나만 열린다.
 * 추가·수정은 시트이고 삭제는 상세 더보기의 확인 시트에서만 한다. 광고는 없다.
 * 읽기: 자산 문서 수만큼 1회(처음 또는 10분 뒤), 재진입·저장·삭제 뒤에는 캐시라 0
 * (저장은 자산 목록을 다시 받아 그 문서 수만큼 1회).
 */
export function AssetsPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  // 가계부를 바꾸면 열려 있던 스와이프 상태를 처음으로 돌린다
  return ledgerId ? <AssetsScreen key={ledgerId} ledgerId={ledgerId} /> : null
}

function AssetsScreen({ ledgerId }: { ledgerId: string }) {
  const navigate = useNavigate()
  const { canEdit } = useLedgerPermission(ledgerId)
  const { status, groups, summary, retry } = useAssetList(ledgerId)
  const openCreate = useAssetSheet((state) => state.openCreate)
  const openEdit = useAssetSheet((state) => state.openEdit)

  const open = (asset: Asset) => navigate(ROUTES.assetDetail({ ledgerId, assetId: asset.id }))

  return (
    <div className="-mt-3 pb-fab-clearance">
      {status === 'error' ? (
        <ErrorState title="자산을 불러오지 못했어요" onRetry={retry} />
      ) : (
        <>
          <AssetSummaryCard summary={status === 'ready' ? summary : null} />
          {status === 'loading' ? (
            <div className="-mx-4 mt-4">
              <ListSkeleton rows={5} rowHeight={ASSET_ROW_HEIGHT} />
            </div>
          ) : groups.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-8 w-8" aria-hidden="true" />}
              title="등록한 자산이 없어요"
              description={canEdit ? '통장이나 현금부터 하나 추가해 보세요.' : undefined}
              action={
                canEdit ? (
                  <Button onClick={() => openCreate(ledgerId)}>
                    <Plus className="h-5 w-5" aria-hidden="true" />
                    자산 추가
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <AssetList
              groups={groups}
              swipeable={canEdit}
              onOpen={open}
              onEdit={(asset) => openEdit(ledgerId, asset)}
            />
          )}
        </>
      )}

      {canEdit ? (
        <Fab label="자산 추가" onClick={() => openCreate(ledgerId)}>
          <Plus className="h-6 w-6" aria-hidden="true" />
        </Fab>
      ) : null}
    </div>
  )
}
