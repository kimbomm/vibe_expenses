import { describe, it, expect, vi, beforeEach } from 'vitest'
import { generateEncryptionKey, isEncrypted } from '@vibe/core/crypto/encryption'
import {
  encryptTransaction,
  encryptTransactionUpdate,
  decryptTransaction,
} from '@vibe/core/entities/transaction/lib/transactionCrypto'
import { validateTransactionRow } from '@vibe/core/lib/import/transactionValidator'
import type { Transaction } from '@vibe/core/entities/transaction/model/types'

/**
 * 내역(설명) 선택화: 빈 내역은 암호화하지 않고 빈 문자열('')로 저장한다.
 * 금액·메모 같은 다른 필드는 기존대로 암호화된다.
 */
let key: string

const tx = {
  ledgerId: 'L',
  type: 'expense' as const,
  amount: 3000,
  date: new Date(2026, 0, 1),
  category1: '식비',
  category2: '간식',
  description: '',
}

beforeEach(async () => {
  key = await generateEncryptionKey()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

describe('빈 내역 암호화·복호화', () => {
  it('빈 내역은 빈 문자열로 남고 금액은 암호화된다', async () => {
    const enc = await encryptTransaction(tx, key)
    expect(enc.description).toBe('')
    expect(isEncrypted(enc.amount as unknown as string)).toBe(true)
  })

  it('빈 내역을 복호화해도 오류 없이 빈 문자열이고 console.error가 없다', async () => {
    const enc = await encryptTransaction(tx, key)
    const dec = await decryptTransaction(
      { ...enc, id: '2026-01_a', createdAt: new Date(), createdBy: 'u' } as Transaction,
      key
    )
    expect(dec.description).toBe('')
    expect(dec.amount).toBe(3000)
    expect(console.error).not.toHaveBeenCalled()
  })

  it('내역 필드가 없거나 null인 문서도 빈 문자열로 복호화된다', async () => {
    const base = { ...tx, id: '2026-01_a', createdAt: new Date(), createdBy: 'u' }
    for (const description of [undefined, null]) {
      const dec = await decryptTransaction({ ...base, description } as unknown as Transaction, key)
      expect(dec.description).toBe('')
    }
    expect(console.error).not.toHaveBeenCalled()
  })

  it('수정으로 내역을 비우면 빈 문자열, 값이 있으면 암호문', async () => {
    expect((await encryptTransactionUpdate({ description: '' }, key)).description).toBe('')
    const filled = await encryptTransactionUpdate({ description: '점심' }, key)
    expect(isEncrypted(filled.description!)).toBe(true)
    expect(filled.description).not.toBe('점심')
  })

  it('기존 데이터(내역이 암호화된 거래)는 그대로 복호화된다', async () => {
    const enc = await encryptTransaction({ ...tx, description: '기존 내역' }, key)
    const dec = await decryptTransaction(
      { ...enc, id: '2026-01_a', createdAt: new Date(), createdBy: 'u' } as Transaction,
      key
    )
    expect(dec.description).toBe('기존 내역')
  })
})

describe('가져오기 검증: 내역은 선택', () => {
  const categories = {
    income: {},
    expense: { 식비: ['간식'] },
    payment: {},
    asset: {},
  }
  const row = {
    type: '지출',
    amount: 3000,
    date: '2026-01-01',
    category1: '식비',
    category2: '간식',
  }

  it.each([
    ['열이 없음', undefined],
    ['빈 문자열', ''],
    ['공백만', '   '],
  ])('내역 %s 이면 통과하고 소분류명으로 채운다', (_n, description) => {
    const result = validateTransactionRow({ ...row, description }, 2, categories)
    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(result.transaction!.description).toBe('간식')
  })

  it('숫자로 읽힌 내역은 문자열로 바꾼다', () => {
    const result = validateTransactionRow({ ...row, description: 123 }, 2, categories)
    expect(result.transaction!.description).toBe('123')
  })
})
