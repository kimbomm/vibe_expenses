import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import { generateEncryptionKey, isEncrypted } from '@vibe/core/crypto/encryption'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { summarizeAssets } from '@vibe/core/entities/asset/lib/assetGroups'

const L = 'ledger1'
const input = {
  ledgerId: L,
  name: '월급 통장',
  category1: '은행',
  category2: '입출금',
  balance: 1_000_000,
  memo: '급여 계좌',
  isActive: true,
}

beforeEach(async () => {
  fakeDb.reset()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const key = await generateEncryptionKey()
  useLedgerStore.setState({ ledgers: [{ id: L, encryptionKey: key } as any] })
  useAssetStore.setState({
    assets: {},
    assetLogs: {},
    loading: {},
    error: null,
    lastFetched: {},
    logsFetched: {},
  })
})

describe('자산 store 캐시', () => {
  it('저장은 암호문으로 하고 캐시에는 복호화된 값이 들어간다', async () => {
    const id = await useAssetStore.getState().addAsset(input, 'u1')
    const saved = fakeDb.get(`ledgers/${L}/assets/${id}`)!
    expect(isEncrypted(saved.name)).toBe(true)
    expect(isEncrypted(saved.balance)).toBe(true)
    const [cached] = useAssetStore.getState().assets[L]
    expect(cached).toMatchObject({ name: '월급 통장', balance: 1_000_000, memo: '급여 계좌' })
  })

  it('로그를 받은 적이 없으면 저장 후 로그를 다시 읽지 않는다(읽기 절약)', async () => {
    const store = useAssetStore.getState()
    const id = await store.addAsset(input, 'u1')
    expect(useAssetStore.getState().logsFetched[L]).toBeUndefined()

    fakeDb.reads = 0
    await store.updateAsset(L, id, { balance: 2_000_000 }, 'u1')
    // 문서 1건 읽기(현재 값 비교) + 자산 목록 재조회(1건)만, 로그 컬렉션은 읽지 않는다
    expect(fakeDb.reads).toBe(2)
    expect(useAssetStore.getState().assets[L][0].balance).toBe(2_000_000)
    expect(useAssetStore.getState().assetLogs[L]).toBeUndefined()
  })

  it('로그를 받은 뒤에는 저장 후 로그도 갱신한다', async () => {
    const store = useAssetStore.getState()
    const id = await store.addAsset(input, 'u1')
    await store.fetchAssetLogs(L)
    expect(useAssetStore.getState().logsFetched[L]).toBeTypeOf('number')

    await store.updateAsset(L, id, { balance: 3 }, 'u1')
    const types = useAssetStore.getState().assetLogs[L].map((l) => l.type)
    expect(types).toContain('balance_changed')
  })

  it('값이 같으면 쓰기도 이력도 없다', async () => {
    const store = useAssetStore.getState()
    const id = await store.addAsset(input, 'u1')
    await store.fetchAssetLogs(L)
    const before = fakeDb.list(`ledgers/${L}/assetLogs`).length
    await store.updateAsset(L, id, { name: '월급 통장', balance: 1_000_000 }, 'u1')
    expect(fakeDb.list(`ledgers/${L}/assetLogs`).length).toBe(before)
  })

  it('삭제하면 다시 읽지 않고 캐시에서 바로 빠져 순자산이 즉시 맞는다', async () => {
    const store = useAssetStore.getState()
    const keep = await store.addAsset({ ...input, name: '현금', balance: 500 }, 'u1')
    const gone = await store.addAsset(input, 'u1')
    await store.fetchAssetLogs(L)
    expect(summarizeAssets(useAssetStore.getState().assets[L]).net).toBe(1_000_500)

    fakeDb.reads = 0
    await store.deleteAsset(L, gone)
    expect(fakeDb.reads).toBe(0)
    const after = useAssetStore.getState()
    expect(after.assets[L].map((a) => a.id)).toEqual([keep])
    expect(summarizeAssets(after.assets[L]).net).toBe(500)
    expect(after.assetLogs[L].every((l) => l.assetId !== gone)).toBe(true)
  })
})
