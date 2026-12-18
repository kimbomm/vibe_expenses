import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { ROUTES } from '@vibe/core/config/routes'
import { useAssetList } from '@vibe/core/hooks/useAssetList'
import { useAssetSheet } from '../../features/asset-create/model/useAssetSheet'
import { ScreenLoading } from '../../shared/ScreenLoading'

/**
 * `…/assets/new` 주소: 입력 화면은 따로 없고 시트다. 목록으로 보내고 새 자산 시트를 연다.
 * 권한(edit)은 라우트 가드가 이미 확인했다(viewer는 이 화면에 오지 못한다).
 */
function AssetNewRedirectMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const openCreate = useAssetSheet((state) => state.openCreate)

  useEffect(() => {
    if (ledgerId) openCreate(ledgerId)
  }, [ledgerId, openCreate])

  if (!ledgerId) return <ScreenLoading />
  return <Navigate to={ROUTES.assets({ ledgerId })} replace />
}

/**
 * `…/assets/:assetId/edit` 주소: 빈 폼을 열지 않는다. 자산 목록을 받은 뒤 그 자산의 상세로 보내고
 * 수정 시트를 연다(자산이 없으면 상세의 "찾을 수 없어요" 화면).
 */
function AssetEditRedirectMobile() {
  const { ledgerId, assetId } = useParams<{ ledgerId: string; assetId: string }>()
  const { status, assets, retry } = useAssetList(ledgerId)
  const openEdit = useAssetSheet((state) => state.openEdit)
  const asset = assets.find((a) => a.id === assetId && a.isActive)

  useEffect(() => {
    if (ledgerId && status === 'ready' && asset) openEdit(ledgerId, asset)
  }, [ledgerId, status, asset, openEdit])

  if (!ledgerId || !assetId) return <ScreenLoading />
  if (status === 'error') return <ErrorState title="자산을 불러오지 못했어요" onRetry={retry} />
  if (status !== 'ready') return <ScreenLoading />
  return <Navigate to={ROUTES.assetDetail({ ledgerId, assetId })} replace />
}

/** router가 한 번만 lazy로 가져오도록 두 경우를 한 컴포넌트로 묶는다 */
export function AssetEntryRedirectMobile({ mode }: { mode: 'new' | 'edit' }) {
  return mode === 'new' ? <AssetNewRedirectMobile /> : <AssetEditRedirectMobile />
}
