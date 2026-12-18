import { lazy, Suspense } from 'react'
import { useAssetFormStore } from '../../model/assetFormStore'

// 폼은 처음 열 때 내려받는다(초기 로드에 넣지 않는다)
const AssetFormModal = lazy(() => import('./AssetFormModal'))

/** 자산 화면에 한 번만 둔다. 요청이 있을 때만 모달을 그린다 */
export function AssetFormHost() {
  const request = useAssetFormStore((s) => s.request)
  const close = useAssetFormStore((s) => s.close)
  if (!request) return null
  return (
    <Suspense fallback={null}>
      <AssetFormModal key={request.key} request={request} onClose={close} />
    </Suspense>
  )
}
