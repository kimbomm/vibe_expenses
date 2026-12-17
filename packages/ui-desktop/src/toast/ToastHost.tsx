import { lazy, Suspense, useSyncExternalStore } from 'react'
import { getToasts, subscribe } from './toastStore'

// 토스트가 처음 뜰 때 모양(아이콘 포함)을 내려받는다. 셸 초기 로드에는 구독 코드만 들어간다
const ToastView = lazy(() => import('./ToastView'))

/** 셸 레이아웃에 한 번만 둔다. 화면 위 가운데에 뜨고 드로어·모달보다 위(레이어 toast 70)다 */
export function ToastHost() {
  const current = useSyncExternalStore(subscribe, getToasts, getToasts)
  const item = current[0]
  if (!item) return null
  return (
    <Suspense fallback={null}>
      <ToastView item={item} />
    </Suspense>
  )
}
