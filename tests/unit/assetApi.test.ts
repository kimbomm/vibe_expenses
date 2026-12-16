import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import {
  createAsset,
  updateAssetById,
  deleteAssetById,
  deactivateAsset,
  getAssetById,
  getAssetsByLedger,
  getAssetLogsByLedger,
  getAssetLogsByAssetId,
} from '@vibe/core/entities/asset/api/assetApi'

const L = 'ledger1'
// API는 암호화된 문자열을 그대로 다룬다 (암호화는 store 레이어 책임)
const enc = (s: string) => s as unknown as number
const baseAsset = {
  ledgerId: L,
  name: 'ENC_NAME',
  category1: '은행',
  category2: '입출금',
  balance: enc('ENC_BAL'),
  currency: 'KRW' as const,
  isActive: true,
}

const logs = () => fakeDb.list(`ledgers/${L}/assetLogs`).map((p) => fakeDb.get(p)!)

beforeEach(() => {
  fakeDb.reset()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('createAsset', () => {
  it('이름·잔액·메모를 변환 없이 저장하고 생성 로그를 남긴다', async () => {
    const id = await createAsset({ ...baseAsset, memo: 'ENC_MEMO' }, 'u1')
    const saved = fakeDb.get(`ledgers/${L}/assets/${id}`)!
    expect(saved.name).toBe('ENC_NAME')
    expect(saved.balance).toBe('ENC_BAL')
    expect(saved.memo).toBe('ENC_MEMO')
    expect(saved.createdBy).toBe('u1')

    const [log] = logs()
    expect(log.type).toBe('created')
    expect(log.assetId).toBe(id)
    expect(log.newBalance).toBe('ENC_BAL')
    expect(log.previousBalance).toBeNull()
  })

  it('메모가 없으면 null, isActive 기본값 true', async () => {
    const { isActive: _isActive, ...rest } = baseAsset
    const id = await createAsset(rest as any, 'u1')
    const saved = fakeDb.get(`ledgers/${L}/assets/${id}`)!
    expect(saved.memo).toBeNull()
    expect(saved.isActive).toBe(true)
  })

  // 알려진 위험: 생성 로그 description에 자산 이름 평문이 들어간다.
  // 호출자가 암호화된 name을 넘기면 암호문이 들어가고, 평문을 넘기면 평문이 로그에 저장된다.
  it('생성 로그 description은 전달된 name 문자열을 그대로 포함한다', async () => {
    await createAsset({ ...baseAsset, name: 'ENC_NAME' }, 'u1')
    expect(logs()[0].description).toBe("자산 'ENC_NAME' 추가")
  })
})

describe('updateAssetById: 로그 분기', () => {
  let id: string
  beforeEach(async () => {
    id = await createAsset(baseAsset, 'u1')
    fakeDb.docs.forEach((_v, k) => k.includes('/assetLogs/') && fakeDb.docs.delete(k))
  })

  it('잔액이 바뀌면 balance_changed 로그에 이전/새 잔액과 memoPlain을 기록한다', async () => {
    await updateAssetById(L, id, { balance: enc('ENC_BAL2') }, 'u2', { memoPlain: 'ENC_REASON' })
    const [log] = logs()
    expect(log.type).toBe('balance_changed')
    expect(log.previousBalance).toBe('ENC_BAL')
    expect(log.newBalance).toBe('ENC_BAL2')
    expect(log.description).toBe('ENC_REASON')
    expect(log.createdBy).toBe('u2')
    expect(fakeDb.get(`ledgers/${L}/assets/${id}`)!.balance).toBe('ENC_BAL2')
  })

  it('잔액이 같으면 balance_changed 로그를 만들지 않는다', async () => {
    await updateAssetById(L, id, { balance: enc('ENC_BAL') }, 'u2')
    expect(logs().filter((l) => l.type === 'balance_changed')).toHaveLength(0)
  })

  it('비활성화/재활성화 로그', async () => {
    await deactivateAsset(L, id, 'u2')
    expect(logs().map((l) => l.type)).toEqual(['deactivated'])
    await updateAssetById(L, id, { isActive: true }, 'u2')
    expect(logs().map((l) => l.type)).toEqual(['deactivated', 'reactivated'])
    expect(fakeDb.get(`ledgers/${L}/assets/${id}`)!.isActive).toBe(true)
  })

  it('이름만 수정하면 updated 로그', async () => {
    await updateAssetById(L, id, { name: 'ENC_NAME2' }, 'u2')
    expect(logs().map((l) => l.type)).toEqual(['updated'])
    expect(fakeDb.get(`ledgers/${L}/assets/${id}`)!.name).toBe('ENC_NAME2')
  })

  it('ledgerId는 문서에 쓰지 않는다', async () => {
    await updateAssetById(L, id, { ledgerId: 'other', name: 'X' }, 'u2')
    expect(fakeDb.get(`ledgers/${L}/assets/${id}`)!.ledgerId).toBeUndefined()
  })

  it('빈 memo는 null, undefined memo는 필드 유지', async () => {
    await updateAssetById(L, id, { memo: enc('ENC_MEMO') as unknown as string }, 'u2')
    await updateAssetById(L, id, { memo: undefined, balance: enc('ENC_BAL') }, 'u2')
    expect(fakeDb.get(`ledgers/${L}/assets/${id}`)!.memo).toBe('ENC_MEMO')
    await updateAssetById(L, id, { memo: '' }, 'u2')
    expect(fakeDb.get(`ledgers/${L}/assets/${id}`)!.memo).toBeNull()
  })

  it('존재하지 않는 자산 수정은 예외', async () => {
    await expect(updateAssetById(L, 'missing', { name: 'x' }, 'u2')).rejects.toThrow()
  })

  it('수정 로그 description에 기존 자산 이름이 그대로 들어간다(암호화된 이름이 그대로 노출되는지 확인용)', async () => {
    await updateAssetById(L, id, { name: 'ENC_NAME2' }, 'u2')
    expect(logs()[0].description).toBe("자산 'ENC_NAME' 정보 수정")
  })
})

describe('조회/삭제', () => {
  it('자산 목록은 암호화된 값을 그대로 돌려주고 currency 기본값은 KRW', async () => {
    const id = await createAsset(baseAsset, 'u1')
    fakeDb.get(`ledgers/${L}/assets/${id}`)!.currency = ''
    const list = await getAssetsByLedger(L)
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('ENC_NAME')
    expect(list[0].balance).toBe('ENC_BAL')
    expect(list[0].currency).toBe('KRW')
  })

  it('없는 자산은 null', async () => {
    expect(await getAssetById(L, 'nope')).toBeNull()
  })

  it('자산별 로그 필터링', async () => {
    const a = await createAsset(baseAsset, 'u1')
    const b = await createAsset(baseAsset, 'u1')
    expect(await getAssetLogsByLedger(L)).toHaveLength(2)
    const aLogs = await getAssetLogsByAssetId(L, a)
    expect(aLogs).toHaveLength(1)
    expect(aLogs[0].assetId).toBe(a)
    expect(b).not.toBe(a)
  })

  it('삭제는 자산 문서만 지우고 로그는 남긴다', async () => {
    const id = await createAsset(baseAsset, 'u1')
    await deleteAssetById(L, id)
    expect(await getAssetById(L, id)).toBeNull()
    expect(logs()).toHaveLength(1)
  })
})
