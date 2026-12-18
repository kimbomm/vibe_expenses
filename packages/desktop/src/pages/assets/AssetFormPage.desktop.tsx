import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { useAssetList } from '@vibe/core/hooks/useAssetList'
import { openAssetForm } from '../../features/asset-create/model/assetFormStore'
import { ScreenLoading } from '../../shared/ScreenLoading'
import { SELECTED_ASSET_PARAM } from './AssetsPage.desktop'

/**
 * 옛 주소(`…/assets/new`, `…/assets/:id/edit`)로 들어왔을 때의 입구.
 * PC는 자산 입력을 모달로 하므로 화면이 따로 없다. 자산 목록으로 옮겨 가서 모달을 연다.
 * 권한(owner·editor)은 라우터의 LedgerRouteGuard가 먼저 확인한다
 */
export function AssetFormPageDesktop() {
  const { ledgerId, assetId } = useParams<{ ledgerId: string; assetId?: string }>()
  const navigate = useNavigate()
  const { status, assets } = useAssetList(ledgerId)

  useEffect(() => {
    if (!ledgerId) return
    const list = ROUTES.assets({ ledgerId })

    if (!assetId) {
      navigate(list, { replace: true })
      openAssetForm({
        ledgerId,
        onSaved: (id) =>
          navigate(`${list}?${SELECTED_ASSET_PARAM}=${encodeURIComponent(id)}`, { replace: true }),
      })
      return
    }
    if (status === 'loading') return
    const found = assets.find((a) => a.id === assetId && a.isActive)
    navigate(list, { replace: true })
    if (found) openAssetForm({ ledgerId, asset: found })
    else showToast('자산을 찾을 수 없어요. 삭제됐거나 주소가 맞지 않아요', { tone: 'error' })
  }, [ledgerId, assetId, status, assets, navigate])

  return <ScreenLoading />
}
