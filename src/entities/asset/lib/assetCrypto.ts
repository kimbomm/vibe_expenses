/**
 * 자산 데이터 암호화/복호화 헬퍼
 */

import {
  encrypt,
  decrypt,
  encryptNumber,
  decryptNumber,
  isEncrypted,
  preloadKey,
} from '@/shared/lib/crypto/encryption'
import type { Asset, AssetLog, NewAsset } from '../model/types'

/**
 * 자산 데이터 암호화 (저장 전)
 */
export async function encryptAsset(asset: NewAsset, encryptionKey: string): Promise<NewAsset> {
  if (!encryptionKey) return asset

  return {
    ...asset,
    name: await encrypt(asset.name, encryptionKey),
    balance: (await encryptNumber(asset.balance, encryptionKey)) as unknown as number,
    memo: asset.memo ? await encrypt(asset.memo, encryptionKey) : undefined,
  }
}

/**
 * 자산 데이터 복호화 (조회 후)
 */
export async function decryptAsset(asset: Asset, encryptionKey: string): Promise<Asset> {
  if (!encryptionKey) return asset

  const nameIsEncrypted = isEncrypted(asset.name)
  const balanceIsEncrypted =
    typeof asset.balance === 'string' && isEncrypted(asset.balance as unknown as string)
  const memoIsEncrypted = asset.memo && isEncrypted(asset.memo)

  return {
    ...asset,
    name: nameIsEncrypted ? await decrypt(asset.name, encryptionKey) : asset.name,
    balance: balanceIsEncrypted
      ? await decryptNumber(asset.balance as unknown as string, encryptionKey)
      : asset.balance,
    memo: memoIsEncrypted ? await decrypt(asset.memo!, encryptionKey) : asset.memo,
  }
}

/**
 * 자산 목록 복호화 (배치 최적화)
 */
export async function decryptAssets(assets: Asset[], encryptionKey: string): Promise<Asset[]> {
  if (!encryptionKey || assets.length === 0) return assets

  // 키를 미리 로드하여 캐싱
  await preloadKey(encryptionKey)

  return Promise.all(assets.map((a) => decryptAsset(a, encryptionKey)))
}

/**
 * 자산 업데이트 데이터 암호화
 */
export async function encryptAssetUpdate(
  updates: Partial<Omit<Asset, 'id' | 'createdAt' | 'createdBy'>>,
  encryptionKey: string
): Promise<Partial<Omit<Asset, 'id' | 'createdAt' | 'createdBy'>>> {
  if (!encryptionKey) return updates

  const encrypted = { ...updates }

  if (updates.name !== undefined) {
    encrypted.name = await encrypt(updates.name, encryptionKey)
  }
  if (updates.balance !== undefined) {
    encrypted.balance = (await encryptNumber(updates.balance, encryptionKey)) as unknown as number
  }
  if (updates.memo !== undefined) {
    encrypted.memo = await encrypt(updates.memo, encryptionKey)
  }

  return encrypted
}

/**
 * 자산 로그 암호화 (저장 전)
 */
export async function encryptAssetLog(
  log: Omit<AssetLog, 'id' | 'createdAt'>,
  encryptionKey: string
): Promise<Omit<AssetLog, 'id' | 'createdAt'>> {
  if (!encryptionKey) return log

  return {
    ...log,
    previousBalance:
      log.previousBalance !== undefined
        ? ((await encryptNumber(log.previousBalance, encryptionKey)) as unknown as number)
        : undefined,
    newBalance:
      log.newBalance !== undefined
        ? ((await encryptNumber(log.newBalance, encryptionKey)) as unknown as number)
        : undefined,
    description: await encrypt(log.description, encryptionKey),
  }
}

/**
 * 자산 로그 복호화 (조회 후)
 */
export async function decryptAssetLog(log: AssetLog, encryptionKey: string): Promise<AssetLog> {
  if (!encryptionKey) return log

  const prevBalanceIsEncrypted =
    log.previousBalance !== undefined &&
    typeof log.previousBalance === 'string' &&
    isEncrypted(log.previousBalance as unknown as string)
  const newBalanceIsEncrypted =
    log.newBalance !== undefined &&
    typeof log.newBalance === 'string' &&
    isEncrypted(log.newBalance as unknown as string)
  const descriptionIsEncrypted = isEncrypted(log.description)

  return {
    ...log,
    previousBalance: prevBalanceIsEncrypted
      ? await decryptNumber(log.previousBalance as unknown as string, encryptionKey)
      : log.previousBalance,
    newBalance: newBalanceIsEncrypted
      ? await decryptNumber(log.newBalance as unknown as string, encryptionKey)
      : log.newBalance,
    description: await decryptLogDescription(
      log.description,
      descriptionIsEncrypted,
      encryptionKey
    ),
  }
}

async function decryptLogDescription(
  description: string,
  isFullyEncrypted: boolean,
  encryptionKey: string
): Promise<string> {
  // 전체가 하나의 암호문인 경우
  if (isFullyEncrypted) {
    return decrypt(description, encryptionKey)
  }

  // 과거 데이터 호환:
  // "자산 '<암호문>' 추가" 처럼 문장 안에 암호문 토큰이 섞여 있는 경우 처리
  const tokens = description.split(' ')
  const decryptedTokens = await Promise.all(
    tokens.map(async (rawToken) => {
      const stripped = rawToken.replace(/^['"]|['"]$/g, '')
      if (stripped && isEncrypted(stripped)) {
        try {
          const decrypted = await decrypt(stripped, encryptionKey)
          return decrypted
        } catch {
          return rawToken
        }
      }
      return rawToken
    })
  )

  return decryptedTokens.join(' ')
}

/**
 * 자산 로그 목록 복호화 (배치 최적화)
 */
export async function decryptAssetLogs(
  logs: AssetLog[],
  encryptionKey: string
): Promise<AssetLog[]> {
  if (!encryptionKey || logs.length === 0) return logs

  // 키를 미리 로드하여 캐싱
  await preloadKey(encryptionKey)

  return Promise.all(logs.map((l) => decryptAssetLog(l, encryptionKey)))
}
