import { lazy, Suspense } from 'react'

/**
 * 데이터 관리 모달 4종의 lazy 진입점. 모달을 열 때만 내려받아 xlsx가 초기 JS와
 * 화면 청크에 들어가지 않는다. 설정 카드와 거래·자산·카테고리 툴바가 같은 모달을 쓴다
 */
const ImportTransaction = lazy(() => import('./ImportTransactionModal'))
const ExportTransaction = lazy(() => import('./ExportTransactionModal'))
const ExportAsset = lazy(() => import('./ExportAssetModal'))
const ImportCategory = lazy(() => import('./ImportCategoryModal'))

interface DataModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  ledgerId: string
}

// 닫으면 언마운트해 진행 중인 작업과 상태를 버린다(다시 열면 처음부터)
export function ImportTransactionModal({ open, onOpenChange, ledgerId }: DataModalProps) {
  return open ? (
    <Suspense fallback={null}>
      <ImportTransaction onOpenChange={onOpenChange} ledgerId={ledgerId} />
    </Suspense>
  ) : null
}

export function ExportTransactionModal({ open, onOpenChange, ledgerId }: DataModalProps) {
  return open ? (
    <Suspense fallback={null}>
      <ExportTransaction onOpenChange={onOpenChange} ledgerId={ledgerId} />
    </Suspense>
  ) : null
}

export function ExportAssetModal({ open, onOpenChange, ledgerId }: DataModalProps) {
  return open ? (
    <Suspense fallback={null}>
      <ExportAsset onOpenChange={onOpenChange} ledgerId={ledgerId} />
    </Suspense>
  ) : null
}

export function ImportCategoryModal({ open, onOpenChange, ledgerId }: DataModalProps) {
  return open ? (
    <Suspense fallback={null}>
      <ImportCategory onOpenChange={onOpenChange} ledgerId={ledgerId} />
    </Suspense>
  ) : null
}
