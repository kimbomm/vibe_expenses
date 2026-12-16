import { describe, expect, it, vi } from 'vitest'

vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))

import { selectExportTransactions } from '@vibe/core/features/transaction-export/model/useExportTransaction'
import {
  selectExportAssets,
  selectExportAssetLogs,
} from '@vibe/core/features/asset-export/model/useExportAsset'

describe('내보내기 셀렉터', () => {
  it('스토어가 비어 있어도 매 호출마다 같은 참조를 반환한다 (zustand 5 무한 루프 방지)', () => {
    const state = { transactions: {}, assets: {}, assetLogs: {} }
    expect(selectExportTransactions('l1')(state)).toBe(selectExportTransactions('l1')(state))
    expect(selectExportTransactions('l1')(state)).toBe(selectExportTransactions('l2')(state))
    expect(selectExportAssets('l1')(state)).toBe(selectExportAssets('l1')(state))
    expect(selectExportAssetLogs('l1')(state)).toBe(selectExportAssetLogs('l1')(state))
    expect(selectExportAssets('l1')(state)).toEqual([])
  })

  it('데이터가 있으면 저장된 배열 그대로 반환한다', () => {
    const list: never[] = []
    const state = { transactions: { l1: list }, assets: { l1: list }, assetLogs: { l1: list } }
    expect(selectExportTransactions('l1')(state)).toBe(list)
    expect(selectExportAssets('l1')(state)).toBe(list)
    expect(selectExportAssetLogs('l1')(state)).toBe(list)
  })
})
