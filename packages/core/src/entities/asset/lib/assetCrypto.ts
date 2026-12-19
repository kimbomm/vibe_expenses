/**
 * 자산 데이터 암호화/복호화 헬퍼
 */

import {
  encrypt,
  decrypt,
  encryptNumber,
  decryptAmountField,
  isEncrypted,
  preloadKey,
} from '../../../crypto/encryption'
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
 * 자산 데이터 복호화 (조회 후).
 * 잔액을 읽을 수 없으면 balance는 NaN이다(0으로 바꾸지 않는다). 순자산 합계는 이 자산을 빼고
 * unreadableCount로 알린다(lib/assetGroups.ts)
 */
export async function decryptAsset(asset: Asset, encryptionKey: string): Promise<Asset> {
  if (!encryptionKey) return { ...asset, balance: await decryptAmountField(asset.balance) }

  const nameIsEncrypted = isEncrypted(asset.name)
  const memoIsEncrypted = asset.memo && isEncrypted(asset.memo)

  return {
    ...asset,
    name: nameIsEncrypted ? await decrypt(asset.name, encryptionKey) : asset.name,
    balance: await decryptAmountField(asset.balance, encryptionKey),
    memo: memoIsEncrypted ? await decrypt(asset.memo!, encryptionKey) : asset.memo,
  }
}

/**
 * 자산 목록 복호화 (배치 최적화)
 */
export async function decryptAssets(assets: Asset[], encryptionKey: string): Promise<Asset[]> {
  if (assets.length === 0) return assets
  if (!encryptionKey) return Promise.all(assets.map((a) => decryptAsset(a, '')))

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

/** 이력의 이전·이후 잔액. 값이 없으면(null·undefined) 그대로 없음, 있는데 읽을 수 없으면 NaN */
async function decryptLogBalance(
  value: number | undefined,
  encryptionKey: string
): Promise<number | undefined> {
  if (value === undefined || value === null) return value
  return decryptAmountField(value, encryptionKey)
}

/**
 * 자산 로그 복호화 (조회 후). 읽을 수 없는 잔액은 NaN이고, 이력 화면(lib/assetHistory.ts)이
 * 잔액 변경 항목을 빼거나 금액 없이 보인다
 */
export async function decryptAssetLog(log: AssetLog, encryptionKey: string): Promise<AssetLog> {
  if (!encryptionKey) return log

  const descriptionIsEncrypted = isEncrypted(log.description)

  return {
    ...log,
    previousBalance: await decryptLogBalance(log.previousBalance, encryptionKey),
    newBalance: await decryptLogBalance(log.newBalance, encryptionKey),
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
