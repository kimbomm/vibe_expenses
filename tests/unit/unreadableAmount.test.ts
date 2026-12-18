import { beforeAll, describe, expect, it, vi } from 'vitest'

// 부채 판별(lib/utils/asset)이 기본 카테고리 API를 거쳐 Firebase 설정을 읽으므로 막아 둔다
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import {
  decryptAmountField,
  decryptNumber,
  encrypt,
  encryptNumber,
  generateEncryptionKey,
} from '@vibe/core/crypto/encryption'
import { decryptTransaction } from '@vibe/core/entities/transaction/lib/transactionCrypto'
import { decryptAsset, decryptAssetLog } from '@vibe/core/entities/asset/lib/assetCrypto'
import { groupAssets, summarizeAssets } from '@vibe/core/entities/asset/lib/assetGroups'
import { buildAssetHistory } from '@vibe/core/entities/asset/lib/assetHistory'
import { summarizeMonth } from '@vibe/core/features/home-summary/lib/summarizeMonth'
import { summarizeByDay } from '@vibe/core/features/transaction-history/lib/dayGroups'
import { sumTransactions } from '@vibe/core/features/transaction-search/lib/filterTransactions'
import {
  draftFromAsset,
  draftToAssetUpdate,
  validateAssetDraft,
} from '@vibe/core/features/asset-create/lib/assetDraft'
import { draftFromTransaction, validateDraft } from '@vibe/core/lib/utils/transactionDraft'
import {
  UNREADABLE_AMOUNT_LABEL,
  amountForSort,
  formatCurrency,
  formatNumber,
  isReadableAmount,
  unreadableAmountNotice,
} from '@vibe/core/lib/utils'
import {
  formatSignedWon as desktopSignedWon,
  formatWon as desktopWon,
} from '../../packages/desktop/src/shared/formatWon'
import {
  formatSignedWon as mobileSignedWon,
  formatWon as mobileWon,
} from '../../packages/mobile/src/shared/formatWon'
import type { Asset, AssetLog, Transaction } from '@vibe/core/types'

const enc = (s: string) => s as unknown as number

let key: string
let otherKey: string
/** 세 가지 읽을 수 없는 금액: 다른 키로 암호화, 손상(GCM 태그 변조), 숫자가 아닌 평문 */
let unreadable: Record<'otherKey' | 'tampered' | 'notNumber', string>
let readable5000: string

beforeAll(async () => {
  key = await generateEncryptionKey()
  otherKey = await generateEncryptionKey()
  const tamperedBytes = Buffer.from(await encryptNumber(1000, key), 'base64')
  tamperedBytes[tamperedBytes.length - 1] ^= 0xff
  unreadable = {
    otherKey: await encryptNumber(1_000_000, otherKey),
    tampered: tamperedBytes.toString('base64'),
    notNumber: await encrypt('만원', key),
  }
  readable5000 = await encryptNumber(5000, key)
})

const cases = ['otherKey', 'tampered', 'notNumber'] as const

describe('decryptNumber: 실패를 0과 구분한다', () => {
  it.each(cases)('%s → NaN', async (kind) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await decryptNumber(unreadable[kind], key)).toBeNaN()
  })

  it('정상 값은 그대로', async () => {
    expect(await decryptNumber(readable5000, key)).toBe(5000)
    expect(await decryptNumber(await encryptNumber(0, key), key)).toBe(0)
  })

  it('실패해도 암호문·키·평문을 로그에 남기지 않는다(오류 이름만)', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await decryptNumber(unreadable.otherKey, key)
    await decryptNumber(unreadable.tampered, key)
    const logged = JSON.stringify(spy.mock.calls)
    expect(spy).toHaveBeenCalled()
    expect(logged).not.toContain(unreadable.otherKey)
    expect(logged).not.toContain(unreadable.tampered)
    expect(logged).not.toContain(key)
    expect(logged).not.toContain('1000000')
    for (const call of spy.mock.calls) {
      for (const arg of call) expect(typeof arg).toBe('string')
    }
  })
})

describe('decryptAmountField: 저장된 금액 필드', () => {
  it('암호화되지 않은 옛 숫자·숫자 글자는 그대로', async () => {
    expect(await decryptAmountField(1200, key)).toBe(1200)
    expect(await decryptAmountField('3400', key)).toBe(3400)
  })

  it('키가 없거나 값이 없거나 숫자가 아니면 NaN', async () => {
    expect(await decryptAmountField(readable5000)).toBeNaN()
    expect(await decryptAmountField(undefined, key)).toBeNaN()
    expect(await decryptAmountField('abc', key)).toBeNaN()
    expect(await decryptAmountField(Number.POSITIVE_INFINITY, key)).toBeNaN()
  })
})

describe('encryptNumber: 읽을 수 없는 금액은 저장하지 않는다', () => {
  it.each([NaN, Infinity, -Infinity])('%s → 예외', async (value) => {
    await expect(encryptNumber(value, key)).rejects.toThrow()
  })
})

const tx = (partial: Partial<Transaction>): Transaction => ({
  id: `t${Math.random()}`,
  ledgerId: 'l1',
  type: 'expense',
  amount: 0,
  date: new Date(2026, 11, 15),
  category1: '식비',
  category2: '외식',
  description: '',
  createdAt: new Date(2026, 11, 15),
  createdBy: 'u1',
  ...partial,
})

const asset = (partial: Partial<Asset>): Asset => ({
  id: `a${Math.random()}`,
  ledgerId: 'l1',
  name: '자산',
  category1: '은행',
  category2: '입출금',
  balance: 0,
  currency: 'KRW',
  isActive: true,
  createdAt: new Date(2026, 0, 1),
  updatedAt: new Date(2026, 0, 1),
  createdBy: 'u1',
  ...partial,
})

describe('엔티티 복호화: 읽을 수 없는 금액은 NaN으로 남는다(0 아님)', () => {
  it.each(cases)('거래 amount (%s)', async (kind) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await decryptTransaction(tx({ amount: enc(unreadable[kind]) }), key)
    expect(result.amount).toBeNaN()
  })

  it.each(cases)('자산 balance (%s)', async (kind) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await decryptAsset(asset({ balance: enc(unreadable[kind]) }), key)
    expect(result.balance).toBeNaN()
  })

  it.each(cases)('자산 이력 이전·이후 잔액 (%s)', async (kind) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const log: AssetLog = {
      id: 'g1',
      assetId: 'a1',
      ledgerId: 'l1',
      type: 'balance_changed',
      previousBalance: enc(unreadable[kind]),
      newBalance: enc(readable5000),
      description: '',
      createdAt: new Date(),
      createdBy: 'u1',
    }
    const result = await decryptAssetLog(log, key)
    expect(result.previousBalance).toBeNaN()
    expect(result.newBalance).toBe(5000)
  })

  it('이력에 잔액이 없으면(null) 그대로 없음', async () => {
    const log = {
      id: 'g1',
      assetId: 'a1',
      ledgerId: 'l1',
      type: 'updated',
      previousBalance: null,
      newBalance: null,
      description: '',
      createdAt: new Date(),
      createdBy: 'u1',
    } as unknown as AssetLog
    const result = await decryptAssetLog(log, key)
    expect(result.previousBalance).toBeNull()
  })

  it('키가 없으면 암호문 금액은 NaN(글자가 숫자 자리에 남지 않는다)', async () => {
    const result = await decryptTransaction(tx({ amount: enc(readable5000) }), '')
    expect(result.amount).toBeNaN()
    expect((await decryptAsset(asset({ balance: 700 }), '')).balance).toBe(700)
  })
})

describe('합계에서 빼고 건수를 알린다', () => {
  const list = [
    tx({ type: 'income', amount: 3_000_000, category1: '급여' }),
    tx({ amount: 10_000 }),
    tx({ amount: NaN }),
    tx({ type: 'income', amount: NaN, category1: '급여' }),
    tx({ amount: 2_000, category1: '교통' }),
  ]

  it('summarizeMonth: 홈 월 수입·지출', () => {
    const s = summarizeMonth(list, 2026, 12)
    expect(s.income).toBe(3_000_000)
    expect(s.expense).toBe(12_000)
    expect(s.net).toBe(2_988_000)
    expect(s.unreadableCount).toBe(2)
    expect(s.count).toBe(5)
    expect(s.incomeCount).toBe(2)
    expect(s.expenseCount).toBe(3)
    expect(s.topCategories.map((c) => [c.category, c.amount])).toEqual([
      ['식비', 10_000],
      ['교통', 2_000],
    ])
    expect(s.topCategories.every((c) => Number.isFinite(c.share))).toBe(true)
  })

  it('sumTransactions: 검색 합계', () => {
    expect(sumTransactions(list)).toEqual({
      count: 5,
      income: 3_000_000,
      expense: 12_000,
      unreadableCount: 2,
    })
  })

  it('summarizeByDay: 달력 칸', () => {
    expect(summarizeByDay(list).get('2026-12-15')).toEqual({
      income: 3_000_000,
      expense: 12_000,
      count: 5,
      unreadableCount: 2,
    })
  })

  const categories = { 은행: ['입출금'], 부채: ['카드'] }
  const assets = [
    asset({ name: '가', balance: 1_000_000 }),
    asset({ name: '나', balance: NaN }),
    asset({ name: '다', balance: 500 }),
    asset({ name: '빚', category1: '부채', balance: NaN }),
    asset({ name: '빚2', category1: '부채', balance: 300 }),
  ]

  it('summarizeAssets: 순자산', () => {
    expect(summarizeAssets(assets, categories)).toEqual({
      assets: 1_000_500,
      liabilities: 300,
      net: 1_000_200,
      count: 5,
      unreadableCount: 2,
    })
  })

  it('groupAssets: 그룹 합계에서 빼고, 읽을 수 없는 자산은 그룹 맨 뒤', () => {
    const [bank, debt] = groupAssets(assets, categories)
    expect(bank.total).toBe(1_000_500)
    expect(bank.unreadableCount).toBe(1)
    expect(bank.items.map((a) => a.name)).toEqual(['가', '다', '나'])
    expect(debt.total).toBe(300)
    expect(debt.items.map((a) => a.name)).toEqual(['빚2', '빚'])
  })

  it('groupAssets: 그룹의 자산을 모두 읽을 수 없으면 그룹 합계는 0이 아니라 NaN', () => {
    const [group] = groupAssets([asset({ balance: NaN }), asset({ balance: NaN })], categories)
    expect(group.total).toBeNaN()
    expect(group.unreadableCount).toBe(2)
  })

  it('amountForSort·isReadableAmount', () => {
    expect(isReadableAmount(0)).toBe(true)
    expect(isReadableAmount(NaN)).toBe(false)
    expect(isReadableAmount('100')).toBe(false)
    expect(amountForSort(NaN)).toBe(-Infinity)
    expect(unreadableAmountNotice(0)).toBeNull()
    expect(unreadableAmountNotice(2)).toContain('2건')
  })
})

describe('자산 이력', () => {
  const base = { ledgerId: 'l1', assetId: 'a1', description: '', createdBy: 'u1' }
  it('이전 또는 이후 잔액을 읽을 수 없으면 잔액 변경 항목을 뺀다(0원으로 보이지 않는다)', () => {
    const logs: AssetLog[] = [
      {
        ...base,
        id: 'g1',
        type: 'balance_changed',
        previousBalance: NaN,
        newBalance: 1_000_000,
        createdAt: new Date(2026, 0, 2),
      },
      {
        ...base,
        id: 'g2',
        type: 'balance_changed',
        previousBalance: 1_000,
        newBalance: NaN,
        createdAt: new Date(2026, 0, 3),
      },
      {
        ...base,
        id: 'g3',
        type: 'balance_changed',
        previousBalance: 1_000,
        newBalance: 2_000,
        createdAt: new Date(2026, 0, 4),
      },
    ]
    expect(buildAssetHistory(logs, 'a1').map((i) => i.id)).toEqual(['g3'])
  })

  it('추가 이력의 시작 잔액을 읽을 수 없으면 금액 없이 보인다', () => {
    const logs: AssetLog[] = [
      { ...base, id: 'g1', type: 'created', newBalance: NaN, createdAt: new Date() },
    ]
    const [item] = buildAssetHistory(logs, 'a1')
    expect(item.title).toBe('추가')
    expect(item.to).toBeUndefined()
  })
})

describe('수정 폼: 읽을 수 없는 금액을 0으로 덮어쓰지 않는다', () => {
  it('자산: 초안 잔액은 빈 칸(0), 손대지 않으면 잔액을 저장하지 않는다', () => {
    const current = asset({ name: '통장', balance: NaN })
    const draft = draftFromAsset(current)
    expect(draft.balance).toBe(0)
    expect(validateAssetDraft(draft).balance).toBeUndefined()
    const updates = draftToAssetUpdate(current, { ...draft, name: '새 이름' })
    expect('balance' in updates).toBe(false)
    expect(updates.name).toBe('새 이름')
  })

  it('자산: 새 금액을 입력하면 그 값으로 저장한다', () => {
    const current = asset({ balance: NaN })
    const updates = draftToAssetUpdate(current, { ...draftFromAsset(current), balance: 70_000 })
    expect(updates.balance).toBe(70_000)
  })

  it('자산: 읽을 수 있는 잔액은 기존대로(절댓값이 같으면 넘기지 않는다)', () => {
    const current = asset({ balance: -500 })
    expect('balance' in draftToAssetUpdate(current, draftFromAsset(current))).toBe(false)
  })

  it('거래: 초안 금액은 빈 칸(0)이고 새로 입력해야 저장할 수 있다', () => {
    const draft = draftFromTransaction(tx({ amount: NaN }))
    expect(draft.amount).toBe(0)
    expect(validateDraft(draft).amount).toBeDefined()
  })
})

describe('표시: 0원 대신 안내 문구', () => {
  it('core 포맷터', () => {
    expect(formatNumber(NaN)).toBe(UNREADABLE_AMOUNT_LABEL)
    expect(formatCurrency(NaN)).toBe(UNREADABLE_AMOUNT_LABEL)
    expect(formatNumber(1234)).toBe('1,234')
  })

  it('PC·모바일 formatWon', () => {
    expect(desktopWon(NaN, '+')).toBe(UNREADABLE_AMOUNT_LABEL)
    expect(desktopSignedWon(NaN)).toBe(UNREADABLE_AMOUNT_LABEL)
    expect(desktopWon(1500, '−')).toBe('−1,500원')
    expect(mobileWon(NaN)).toBe(UNREADABLE_AMOUNT_LABEL)
    expect(mobileSignedWon(-NaN)).toBe(UNREADABLE_AMOUNT_LABEL)
    expect(mobileSignedWon(-1500)).toBe('−1,500원')
  })
})
