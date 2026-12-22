import { create } from 'zustand'
import {
  createAsset,
  updateAssetById,
  deleteAssetById,
  deactivateAsset as deactivateAssetApi,
  getAssetById,
  getAssetsByLedger,
  getAssetLogsByLedger,
} from '../api/assetApi'
import {
  encryptAsset,
  encryptAssetUpdate,
  decryptAsset,
  decryptAssets,
  decryptAssetLogs,
} from '../lib/assetCrypto'
import { pickChangedAssetFields } from '../lib/assetChanges'
import { useLedgerStore } from '../../ledger/model/store'
import { encrypt } from '../../../crypto/encryption'
import type { Asset, AssetLog, NewAsset } from './types'

/** 자산·로그 캐시 유지 시간. 이 안에 같은 가계부를 다시 열면 읽지 않는다(카테고리 캐시와 같은 10분) */
export const ASSET_CACHE_TTL_MS = 10 * 60 * 1000

interface AssetState {
  assets: Record<string, Asset[]> // ledgerId -> assets[]
  assetLogs: Record<string, AssetLog[]> // ledgerId -> assetLogs[]
  loading: Record<string, boolean>
  error: string | null
  lastFetched: Record<string, number> // ledgerId -> timestamp
  logsFetched: Record<string, number> // ledgerId -> 자산 로그를 받은 시각

  // Actions
  fetchAssets: (ledgerId: string) => Promise<void>
  fetchAssetLogs: (ledgerId: string) => Promise<void>
  addAsset: (asset: NewAsset, userId: string) => Promise<string>
  updateAsset: (
    ledgerId: string,
    assetId: string,
    updates: Partial<Asset>,
    userId: string
  ) => Promise<void>
  deleteAsset: (ledgerId: string, assetId: string) => Promise<void>
  deactivateAsset: (ledgerId: string, assetId: string, userId: string) => Promise<void>
}

// 가계부의 암호화 키 가져오기
function getEncryptionKey(ledgerId: string): string | undefined {
  const ledgers = useLedgerStore.getState().ledgers
  const ledger = ledgers.find((l) => l.id === ledgerId)
  return ledger?.encryptionKey
}

// 진행 중인 조회. 같은 가계부를 동시에 부르면 새로 읽지 않고 이 요청을 함께 기다린다
// (기다리지 않으면 호출부가 아직 비어 있는 캐시를 보고 실패로 판단한다)
const assetsInflight = new Map<string, Promise<void>>()
const logsInflight = new Map<string, Promise<void>>()

export const useAssetStore = create<AssetState>((set, get) => ({
  assets: {},
  assetLogs: {},
  loading: {},
  error: null,
  lastFetched: {},
  logsFetched: {},

  // 자산 조회
  fetchAssets: async (ledgerId: string) => {
    if (!ledgerId) return

    const loadingKey = `assets_${ledgerId}`
    const inflight = assetsInflight.get(loadingKey)
    if (inflight) return inflight
    const request = (async () => {
      set((state) => ({
        loading: { ...state.loading, [loadingKey]: true },
        error: null,
      }))

      try {
        let assets = await getAssetsByLedger(ledgerId)

        // 복호화
        const encryptionKey = getEncryptionKey(ledgerId)
        if (encryptionKey) {
          assets = await decryptAssets(assets, encryptionKey)
        }

        set((state) => ({
          assets: { ...state.assets, [ledgerId]: assets },
          loading: { ...state.loading, [loadingKey]: false },
          lastFetched: { ...state.lastFetched, [ledgerId]: Date.now() },
          error: null,
        }))
      } catch (error) {
        console.error('자산 조회 실패:', error)
        set((state) => ({
          loading: { ...state.loading, [loadingKey]: false },
          error: error instanceof Error ? error.message : '자산 조회 실패',
        }))
      }
    })()
    assetsInflight.set(loadingKey, request)
    try {
      await request
    } finally {
      assetsInflight.delete(loadingKey)
    }
  },

  // 자산 로그 조회
  fetchAssetLogs: async (ledgerId: string) => {
    if (!ledgerId) return

    const loadingKey = `logs_${ledgerId}`
    const inflight = logsInflight.get(loadingKey)
    if (inflight) return inflight
    const request = (async () => {
      set((state) => ({
        loading: { ...state.loading, [loadingKey]: true },
        error: null,
      }))

      try {
        let logs = await getAssetLogsByLedger(ledgerId)

        // 복호화
        const encryptionKey = getEncryptionKey(ledgerId)
        if (encryptionKey) {
          logs = await decryptAssetLogs(logs, encryptionKey)
        }

        set((state) => ({
          assetLogs: { ...state.assetLogs, [ledgerId]: logs },
          loading: { ...state.loading, [loadingKey]: false },
          logsFetched: { ...state.logsFetched, [ledgerId]: Date.now() },
          error: null,
        }))
      } catch (error) {
        console.error('자산 로그 조회 실패:', error)
        set((state) => ({
          loading: { ...state.loading, [loadingKey]: false },
          error: error instanceof Error ? error.message : '자산 로그 조회 실패',
        }))
      }
    })()
    logsInflight.set(loadingKey, request)
    try {
      await request
    } finally {
      logsInflight.delete(loadingKey)
    }
  },

  // 자산 추가
  addAsset: async (asset, userId) => {
    try {
      // 암호화
      const encryptionKey = getEncryptionKey(asset.ledgerId)
      const dataToSave = encryptionKey ? await encryptAsset(asset, encryptionKey) : asset

      const assetId = await createAsset(dataToSave, userId)

      // 생성 후 자산을 다시 조회한다. 로그는 이미 받아 둔 경우에만 갱신한다(상세를 열 때 받는다)
      await get().fetchAssets(asset.ledgerId)
      if (get().logsFetched[asset.ledgerId]) await get().fetchAssetLogs(asset.ledgerId)

      return assetId
    } catch (error) {
      console.error('자산 생성 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '자산 생성 실패'
      set({ error: errorMessage })
      throw error
    }
  },

  // 자산 수정
  // 저장된 문서를 읽어 복호화한 값과 입력값을 비교하고, 바뀐 필드만 저장한다.
  // 바뀐 것이 없으면 쓰기·이력(assetLogs)·재조회를 하지 않는다
  updateAsset: async (ledgerId, assetId, updates, userId) => {
    try {
      const encryptionKey = getEncryptionKey(ledgerId)

      const existing = await getAssetById(ledgerId, assetId)
      if (!existing) {
        throw new Error('Asset not found')
      }
      const current = encryptionKey ? await decryptAsset(existing, encryptionKey) : existing
      const changes = pickChangedAssetFields(current, updates)
      if (Object.keys(changes).length === 0) return

      // 잔액 변경 로그의 설명으로 입력한 메모를 남긴다. 평문으로 저장되지 않도록 암호화한다
      const memoForLog = typeof updates.memo === 'string' ? updates.memo : undefined
      const memoPlain =
        memoForLog && encryptionKey ? await encrypt(memoForLog, encryptionKey) : memoForLog

      // 정보 수정 이력 설명: 복호화한 (수정 전) 이름으로 문장을 만들고 문장 전체를 암호화한다.
      // 저장된 이름(암호문)을 문장에 끼워 넣으면 이력에 암호문이 그대로 남는다
      const updatedText = `자산 '${current.name}' 정보 수정`
      const updatedDescription = encryptionKey
        ? await encrypt(updatedText, encryptionKey)
        : updatedText

      const dataToSave = encryptionKey ? await encryptAssetUpdate(changes, encryptionKey) : changes

      await updateAssetById(ledgerId, assetId, dataToSave, userId, {
        memoPlain,
        existing,
        updatedDescription,
      })

      // 수정 후 자산을 다시 조회한다. 로그는 이미 받아 둔 경우에만 갱신한다(상세를 열 때 받는다)
      await get().fetchAssets(ledgerId)
      if (get().logsFetched[ledgerId]) await get().fetchAssetLogs(ledgerId)
    } catch (error) {
      console.error('자산 수정 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '자산 수정 실패'
      set({ error: errorMessage })
      throw error
    }
  },

  // 자산 삭제
  deleteAsset: async (ledgerId, assetId) => {
    try {
      await deleteAssetById(ledgerId, assetId)

      // 다시 읽지 않고 캐시에서 바로 뺀다(읽기 0). 홈 순자산이 즉시 맞는다.
      // 변동 로그 문서는 규칙상 지울 수 없어 서버에 남지만 화면에서는 이 자산의 로그를 뺀다
      set((state) => ({
        assets: {
          ...state.assets,
          [ledgerId]: (state.assets[ledgerId] ?? []).filter((a) => a.id !== assetId),
        },
        assetLogs: {
          ...state.assetLogs,
          [ledgerId]: (state.assetLogs[ledgerId] ?? []).filter((l) => l.assetId !== assetId),
        },
      }))
    } catch (error) {
      console.error('자산 삭제 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '자산 삭제 실패'
      set({ error: errorMessage })
      throw error
    }
  },

  // 자산 비활성화 (소프트 삭제)
  deactivateAsset: async (ledgerId, assetId, userId) => {
    try {
      await deactivateAssetApi(ledgerId, assetId, userId)

      // 비활성화 후 해당 가계부의 자산 및 로그 다시 조회
      await get().fetchAssets(ledgerId)
      await get().fetchAssetLogs(ledgerId)
    } catch (error) {
      console.error('자산 비활성화 실패:', error)
      const errorMessage = error instanceof Error ? error.message : '자산 비활성화 실패'
      set({ error: errorMessage })
      throw error
    }
  },
}))
