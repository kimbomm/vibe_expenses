/**
 * 거래 데이터 암호화/복호화 헬퍼
 */

import {
  encrypt,
  decrypt,
  encryptNumber,
  decryptAmountField,
  isEncrypted,
  preloadKey,
} from '../../../crypto/encryption'
import type { Transaction } from '../model/types'

/**
 * 거래 데이터 암호화 (저장 전)
 */
export async function encryptTransaction(
  transaction: Omit<Transaction, 'id' | 'createdAt' | 'createdBy' | 'updatedBy'>,
  encryptionKey: string
): Promise<Omit<Transaction, 'id' | 'createdAt' | 'createdBy' | 'updatedBy'>> {
  if (!encryptionKey) return transaction

  return {
    ...transaction,
    amount: (await encryptNumber(transaction.amount, encryptionKey)) as unknown as number,
    // 내역이 비어 있으면 암호화하지 않고 빈 문자열로 저장한다(encryption.ts의 encrypt('')와 같은 결과)
    description: transaction.description
      ? await encrypt(transaction.description, encryptionKey)
      : '',
    memo: transaction.memo ? await encrypt(transaction.memo, encryptionKey) : undefined,
  }
}

/**
 * 거래 데이터 복호화 (조회 후).
 * 금액을 읽을 수 없으면(다른 키·손상된 값·숫자가 아닌 값) amount는 NaN이다. 0으로 바꾸지 않는다:
 * 합계는 isReadableAmount로 걸러 내고 화면은 "금액을 읽을 수 없어요"로 표시한다
 */
export async function decryptTransaction(
  transaction: Transaction,
  encryptionKey: string
): Promise<Transaction> {
  if (!encryptionKey) {
    // 키가 없으면 글자 필드는 그대로 두지만, 금액은 암호문 글자가 숫자 자리에 남지 않게 NaN으로 바꾼다
    return { ...transaction, amount: await decryptAmountField(transaction.amount) }
  }

  const description = transaction.description ?? ''
  const descriptionIsEncrypted = isEncrypted(description)
  const memoIsEncrypted = transaction.memo && isEncrypted(transaction.memo)

  return {
    ...transaction,
    amount: await decryptAmountField(transaction.amount, encryptionKey),
    description: descriptionIsEncrypted ? await decrypt(description, encryptionKey) : description,
    memo: memoIsEncrypted ? await decrypt(transaction.memo!, encryptionKey) : transaction.memo,
  }
}

/**
 * 거래 목록 복호화 (배치 최적화)
 */
export async function decryptTransactions(
  transactions: Transaction[],
  encryptionKey: string
): Promise<Transaction[]> {
  if (transactions.length === 0) return transactions
  if (!encryptionKey) return Promise.all(transactions.map((t) => decryptTransaction(t, '')))

  // 키를 미리 로드하여 캐싱 (첫 번째 복호화 딜레이 방지)
  await preloadKey(encryptionKey)

  // 병렬 복호화
  return Promise.all(transactions.map((t) => decryptTransaction(t, encryptionKey)))
}

/**
 * 거래 업데이트 데이터 암호화
 */
export async function encryptTransactionUpdate(
  updates: Partial<Omit<Transaction, 'id' | 'createdAt' | 'createdBy'>>,
  encryptionKey: string
): Promise<Partial<Omit<Transaction, 'id' | 'createdAt' | 'createdBy'>>> {
  if (!encryptionKey) return updates

  const encrypted = { ...updates }

  if (updates.amount !== undefined) {
    encrypted.amount = (await encryptNumber(updates.amount, encryptionKey)) as unknown as number
  }
  if (updates.description !== undefined) {
    encrypted.description = updates.description
      ? await encrypt(updates.description, encryptionKey)
      : ''
  }
  if (updates.memo !== undefined) {
    encrypted.memo = await encrypt(updates.memo, encryptionKey)
  }

  return encrypted
}
