import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useLedgerPermission } from '../../../hooks/useLedgerPermission'
import { useAssetStore } from '../../../entities/asset/model/store'
import {
  exportFlowReducer,
  initialExportFlowState,
  type ExportStep,
} from '../../../lib/export/exportFlow'
import {
  ASSET_NUMBER_HEADERS,
  formatAssetForExport,
  generateAssetExportFilename,
  getAssetExportHeaders,
} from '../../../lib/export/assetExporter'
import { downloadExcel } from '../../../lib/export/excelGenerator'
import type { Asset } from '../../../types'

const EMPTY: Asset[] = []
const EXPORT_ERROR = '내보내지 못했어요. 다시 시도해 주세요'

export interface UseAssetExport {
  /** 내보내기 가능 여부(가계부 멤버면 viewer도 가능) */
  allowed: boolean
  /** 자산 목록을 불러오는 중이다(ready 단계 안의 상태) */
  loadingAssets: boolean
  /** ready(자산 n개 확인) → exporting → saved | error. 자산이 0개면 empty */
  step: ExportStep
  /** 내보낼 자산 수(활성 자산) */
  assetCount: number
  /** saved일 때 파일 이름 */
  filename: string | null
  errorMessage: string | null
  /** [내보내기] */
  startExport: () => void
  /** [다시 시도] (목록을 못 불러왔으면 다시 불러온다) */
  retry: () => void
  close: () => void
}

/**
 * 자산 내보내기 시트·모달 공용 상태 기계. 옵션이 없다(활성 자산만, 이력 시트 없음).
 * 자산은 스토어가 이미 복호화해 둔 값을 쓴다
 */
export function useAssetExport(ledgerId: string): UseAssetExport {
  const { canView } = useLedgerPermission(ledgerId)
  const assets = useAssetStore((s) => s.assets[ledgerId]) ?? EMPTY
  const hasLoaded = useAssetStore((s) => s.assets[ledgerId] !== undefined)
  const [flow, dispatch] = useReducer(exportFlowReducer, initialExportFlowState)
  const [loadingAssets, setLoadingAssets] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const runIdRef = useRef(0)

  const loadAssets = useCallback(async () => {
    if (!ledgerId || !canView) return
    setLoadingAssets(true)
    setLoadFailed(false)
    await useAssetStore.getState().fetchAssets(ledgerId)
    if (useAssetStore.getState().assets[ledgerId] === undefined) setLoadFailed(true)
    setLoadingAssets(false)
  }, [ledgerId, canView])

  useEffect(() => {
    if (!hasLoaded) void loadAssets()
    return () => {
      runIdRef.current += 1
    }
    // 마운트·가계부 변경 때만 불러온다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId])

  const exportable = assets.filter((a) => a.isActive)
  const assetCount = exportable.length

  const startExport = useCallback(() => {
    if (!canView || (flow.step !== 'ready' && flow.step !== 'error') || assetCount === 0) return
    const runId = ++runIdRef.current
    dispatch({ type: 'start' })
    void (async () => {
      try {
        const rows = exportable.map((asset) => formatAssetForExport(asset))
        // xlsx는 파일을 만들 때만 내려받는다
        const { generateExcel } = await import('../../../lib/export/excelGenerator')
        const blob = await generateExcel(
          rows,
          getAssetExportHeaders(),
          '자산현황',
          ASSET_NUMBER_HEADERS
        )
        if (runId !== runIdRef.current) return
        const filename = generateAssetExportFilename()
        downloadExcel(blob, filename)
        dispatch({ type: 'saved', filename })
      } catch {
        if (runId === runIdRef.current) dispatch({ type: 'failed', message: EXPORT_ERROR })
      }
    })()
    // exportable은 assets에서 파생
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, flow.step, assetCount, assets])

  const retry = useCallback(() => {
    if (loadFailed) void loadAssets()
    else startExport()
  }, [loadFailed, loadAssets, startExport])

  const close = useCallback(() => {
    runIdRef.current += 1
    dispatch({ type: 'back-to-ready' })
  }, [])

  const step: ExportStep =
    flow.step === 'ready' && !loadingAssets && !loadFailed && hasLoaded && assetCount === 0
      ? 'empty'
      : loadFailed && flow.step === 'ready'
        ? 'error'
        : flow.step

  return {
    allowed: canView,
    loadingAssets,
    step,
    assetCount,
    filename: flow.filename,
    errorMessage: loadFailed ? EXPORT_ERROR : flow.errorMessage,
    startExport,
    retry,
    close,
  }
}
