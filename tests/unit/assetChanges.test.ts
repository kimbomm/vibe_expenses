import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import { generateEncryptionKey, isEncrypted } from '@vibe/core/crypto/encryption'
import { decryptAssetLog } from '@vibe/core/entities/asset/lib/assetCrypto'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { pickChangedAssetFields } from '@vibe/core/entities/asset/lib/assetChanges'
import type { Asset } from '@vibe/core/entities/asset/model/types'

const L = 'ledger1'
const form = {
  ledgerId: L,
  name: '테스트 통장',
  category1: '은행',
  category2: '입출금',
  balance: 100000,
  memo: '테스트 메모',
}

const logs = () => fakeDb.list(`ledgers/${L}/assetLogs`).map((p) => fakeDb.get(p)!)

describe('pickChangedAssetFields', () => {
  const current: Asset = {
    ...form,
    id: 'a',
    currency: 'KRW',
    isActive: true,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    createdBy: 'u1',
  }

  it('같은 값이면 빈 객체', () => {
    expect(pickChangedAssetFields(current, { ...form })).toEqual({})
  })

  it('바뀐 필드만 고른다', () => {
    expect(pickChangedAssetFields(current, { ...form, balance: 5 })).toEqual({ balance: 5 })
    expect(pickChangedAssetFields(current, { ...form, name: '다른 이름' })).toEqual({
      name: '다른 이름',
    })
  })

  it('undefined 입력과 ledgerId·id 같은 비편집 필드는 무시한다', () => {
    expect(
      pickChangedAssetFields(current, {
        id: 'x',
        ledgerId: 'y',
        balance: undefined,
        memo: undefined,
      })
    ).toEqual({})
  })

  it('메모의 빈 문자열과 없음은 같은 값으로 본다', () => {
    const noMemo = { ...current, memo: undefined }
    expect(pickChangedAssetFields(noMemo, { memo: '' })).toEqual({})
    expect(pickChangedAssetFields(current, { memo: '' })).toEqual({ memo: '' })
  })

  it('잔액은 숫자로 비교한다(문자열 "100000"과 100000은 같다)', () => {
    expect(pickChangedAssetFields(current, { balance: '100000' as unknown as number })).toEqual({})
  })
})

describe('useAssetStore.updateAsset: 값이 그대로면 이력을 만들지 않는다', () => {
  let assetId: string
  let key: string
  // 암호문(Base64, 20자 이상) 패턴. 복호화한 설명에 이런 토큰이 남으면 안 된다
  const CIPHER_PATTERN = /[A-Za-z0-9+/]{20,}={0,2}/
  const decryptedLogs = () =>
    Promise.all(
      fakeDb
        .list(`ledgers/${L}/assetLogs`)
        .map((p) => decryptAssetLog({ ...fakeDb.get(p)!, id: p, ledgerId: L } as any, key))
    )

  beforeEach(async () => {
    fakeDb.reset()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    key = await generateEncryptionKey()
    useLedgerStore.setState({ ledgers: [{ id: L, encryptionKey: key } as any] })
    useAssetStore.setState({ assets: {}, assetLogs: {}, loading: {}, lastFetched: {}, error: null })
    assetId = await useAssetStore.getState().addAsset({ ...form, isActive: true }, 'u1')
    // 생성 로그는 지우고 수정 로그만 본다
    fakeDb.docs.forEach((_v, k) => k.includes('/assetLogs/') && fakeDb.docs.delete(k))
  })

  it('같은 값으로 저장하면 assetLogs가 생기지 않고 자산 문서도 쓰지 않는다', async () => {
    const before = { ...fakeDb.get(`ledgers/${L}/assets/${assetId}`)! }
    fakeDb.writes = 0
    await useAssetStore.getState().updateAsset(L, assetId, { ...form }, 'u1')
    await useAssetStore.getState().updateAsset(L, assetId, { ...form }, 'u1')
    expect(logs()).toHaveLength(0)
    expect(fakeDb.writes).toBe(0)
    // 암호문도 그대로다(다시 암호화해 덮어쓰지 않음)
    expect(fakeDb.get(`ledgers/${L}/assets/${assetId}`)).toEqual(before)
  })

  it('잔액만 바꾸면 balance_changed 이력 1건, 이전·새 잔액은 암호문', async () => {
    await useAssetStore.getState().updateAsset(L, assetId, { ...form, balance: 200000 }, 'u1')
    const all = logs()
    expect(all.map((l) => l.type)).toEqual(['balance_changed'])
    expect(isEncrypted(all[0].previousBalance)).toBe(true)
    expect(isEncrypted(all[0].newBalance)).toBe(true)
    const cached = useAssetStore.getState().assets[L].find((a) => a.id === assetId)!
    expect(cached.balance).toBe(200000)
  })

  it('잔액은 그대로 두고 이름만 바꾸면 updated 이력 1건이고 잔액 암호문은 그대로다', async () => {
    const beforeBalance = fakeDb.get(`ledgers/${L}/assets/${assetId}`)!.balance
    await useAssetStore.getState().updateAsset(L, assetId, { ...form, name: '새 이름' }, 'u1')
    expect(logs().map((l) => l.type)).toEqual(['updated'])
    expect(fakeDb.get(`ledgers/${L}/assets/${assetId}`)!.balance).toBe(beforeBalance)
  })

  it('이름만 바꾼 updated 이력 설명은 통째로 암호화되고, 복호화하면 암호문 없이 수정 전 이름이 들어 있다', async () => {
    await useAssetStore.getState().updateAsset(L, assetId, { ...form, name: '새 이름' }, 'u1')
    const [raw] = logs()
    expect(isEncrypted(raw.description)).toBe(true)
    const [log] = await decryptedLogs()
    expect(log.type).toBe('updated')
    expect(CIPHER_PATTERN.test(log.description)).toBe(false)
    expect(log.description).toBe(`자산 '${form.name}' 정보 수정`)
  })

  it('메모만 바꿔도 updated 이력 1건, 설명에 암호문이 없다', async () => {
    await useAssetStore.getState().updateAsset(L, assetId, { ...form, memo: '바뀐 메모' }, 'u1')
    const all = await decryptedLogs()
    expect(all.map((l) => l.type)).toEqual(['updated'])
    expect(CIPHER_PATTERN.test(all[0].description)).toBe(false)
  })

  it('잔액과 이름을 함께 바꾸면 balance_changed와 updated 두 건이 모두 남는다', async () => {
    await useAssetStore
      .getState()
      .updateAsset(L, assetId, { ...form, balance: 300000, name: '새 이름' }, 'u1')
    const all = await decryptedLogs()
    expect(all.map((l) => l.type).sort()).toEqual(['balance_changed', 'updated'])
    const changed = all.find((l) => l.type === 'balance_changed')!
    expect(changed.previousBalance).toBe(form.balance)
    expect(changed.newBalance).toBe(300000)
    for (const l of all) expect(CIPHER_PATTERN.test(l.description)).toBe(false)
  })

  it('수정 경로의 문서 읽기는 1회다(현재 값 확인용)', async () => {
    fakeDb.reads = 0
    await useAssetStore.getState().updateAsset(L, assetId, { ...form }, 'u1')
    expect(fakeDb.reads).toBe(1)
  })
})
