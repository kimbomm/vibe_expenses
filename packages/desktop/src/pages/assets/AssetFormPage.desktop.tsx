import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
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
  const encryptionKey = useLedgerStore((s) =>
    ledgerId ? s.ledgers.find((l) => l.id === ledgerId)?.encryptionKey : undefined
  )

  useEffect(() => {
    if (!ledgerId || !encryptionKey) return
    let cancelled = false
    const list = ROUTES.assets({ ledgerId })

    const run = async () => {
      if (!assetId) {
        navigate(list, { replace: true })
        openAssetForm({
          ledgerId,
          onSaved: (id) =>
            navigate(`${list}?${SELECTED_ASSET_PARAM}=${encodeURIComponent(id)}`, {
              replace: true,
            }),
        })
        return
      }
      const find = () => useAssetStore.getState().assets[ledgerId]?.find((a) => a.id === assetId)
      let found = find()
      if (!found) {
        const store = useAssetStore
        await store.getState().fetchAssets(ledgerId)
        // 같은 가계부를 이미 읽는 중이면 위 호출은 바로 돌아온다. 끝날 때까지 기다린다
        const loadingKey = `assets_${ledgerId}`
        if (store.getState().loading[loadingKey]) {
          await new Promise<void>((resolve) => {
            const unsubscribe = store.subscribe((state) => {
              if (state.loading[loadingKey]) return
              unsubscribe()
              resolve()
            })
          })
        }
        found = find()
      }
      if (cancelled) return
      navigate(list, { replace: true })
      if (found) openAssetForm({ ledgerId, asset: found })
      else showToast('자산을 찾을 수 없어요. 삭제됐거나 주소가 맞지 않아요', { tone: 'error' })
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [ledgerId, assetId, encryptionKey, navigate])

  return <ScreenLoading />
}
