import { useState } from 'react'
import {
  getAssetsForExport,
  formatAssetForExport,
  getAssetExportHeaders,
  generateAssetExportFilename,
  type AssetExportOptions,
} from '../../../lib/export/assetExporter'
import { useAssetStore } from '../../../entities/asset/model/store'
import type { Asset, AssetLog } from '../../../types'

// 셀렉터가 매번 새 배열을 반환하면 zustand 5에서 무한 렌더링이 발생하므로 고정 참조를 쓴다
const EMPTY_ASSETS: Asset[] = []
const EMPTY_ASSET_LOGS: AssetLog[] = []

export const selectExportAssets =
  (ledgerId: string) =>
  (state: { assets: Record<string, Asset[] | undefined> }): Asset[] =>
    state.assets[ledgerId] ?? EMPTY_ASSETS

export const selectExportAssetLogs =
  (ledgerId: string) =>
  (state: { assetLogs: Record<string, AssetLog[] | undefined> }): AssetLog[] =>
    state.assetLogs[ledgerId] ?? EMPTY_ASSET_LOGS

interface UseExportAssetOptions {
  ledgerId: string
  onCancel: () => void
}

export function useExportAsset({ ledgerId, onCancel }: UseExportAssetOptions) {
  const [options, setOptions] = useState<AssetExportOptions>({
    includeInactive: false,
    includeLogs: false,
  })
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const assets = useAssetStore(selectExportAssets(ledgerId))
  const assetLogs = useAssetStore(selectExportAssetLogs(ledgerId))

  const handleExport = async () => {
    setExporting(true)
    setError(null)

    try {
      const { assets: exportAssets } = await getAssetsForExport(ledgerId, options)
      const formattedAssets = exportAssets.map((asset) => formatAssetForExport(asset))
      const filename = generateAssetExportFilename(options.includeLogs)
      const headers = getAssetExportHeaders()
      // xlsx는 내보내기를 누를 때만 내려받는다
      const { generateExcel, downloadExcel } = await import('../../../lib/export/excelGenerator')
      const blob = await generateExcel(formattedAssets, headers, '자산현황')
      downloadExcel(blob, filename)

      setTimeout(() => {
        onCancel()
      }, 500)
    } catch (err) {
      console.error('보내기 실패:', err)
      setError(err instanceof Error ? err.message : '보내기 중 오류가 발생했습니다.')
    } finally {
      setExporting(false)
    }
  }

  const activeCount = options.includeInactive
    ? assets.length
    : assets.filter((a) => a.isActive).length

  return {
    options,
    setOptions,
    exporting,
    error,
    handleExport,
    activeCount,
    logCount: assetLogs.length,
    onCancel,
  }
}
