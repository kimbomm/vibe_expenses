import { isEncrypted } from '../../../crypto/encryption'
import type { AssetLog, AssetLogType } from '../model/types'

/**
 * AES-GCM 암호문은 IV 12바이트 + 인증 태그 16바이트 이상이라 base64로 40자 이상이다.
 * 복호화에 실패하면 암호문이 그대로 남으므로(crypto/encryption.ts), 화면에 내기 전에 걸러 낸다(D4).
 */
const MIN_CIPHER_LENGTH = 40

function looksEncrypted(token: string): boolean {
  return token.length >= MIN_CIPHER_LENGTH && isEncrypted(token)
}

/** 문장 안(따옴표로 감싼 것 포함)에 복호화되지 못한 암호문이 있는지 */
export function containsCipherText(text: string): boolean {
  return text.split(/\s+/).some((token) => looksEncrypted(token.replace(/^['"]+|['"]+$/g, '')))
}

/** 화면에 내도 되는 글자만 돌려준다. 암호문이 섞여 있으면 빈 문자열 */
export function readableAssetText(value: string | null | undefined): string {
  if (!value) return ''
  return containsCipherText(value) ? '' : value.trim()
}

function readableAmount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 이름이 복호화되지 못했을 때 화면에 보이는 문구. 두 셸이 함께 쓴다 */
export const UNREADABLE_ASSET_NAME = '이름을 읽을 수 없어요'

/** 화면에 낼 자산 이름. 암호문이거나 비어 있으면 안내 문구 */
export function assetDisplayName(name: string | null | undefined): string {
  return readableAssetText(name) || UNREADABLE_ASSET_NAME
}

export interface AssetHistoryItem {
  id: string
  type: AssetLogType
  /** 항목 제목. 예: 잔액 변경 */
  title: string
  /** 잔액 변경 a → b. 잔액을 읽을 수 없으면 항목 자체를 만들지 않는다 */
  from?: number
  to?: number
  /** 잔액 변경에 남긴 메모. 읽을 수 없으면 없다 */
  note?: string
  createdAt: Date
}

const TITLE: Record<AssetLogType, string> = {
  created: '추가',
  updated: '정보 수정',
  balance_changed: '잔액 변경',
  deactivated: '비활성화',
  reactivated: '다시 활성화',
}

/**
 * 한 자산의 변동 내역(최신순). 복호화되지 못한 값(암호문)은 화면에 내보내지 않는다:
 * 메모에 암호문이 있으면 메모만 빼고, 잔액 변경인데 금액을 읽을 수 없으면 항목을 뺀다.
 */
export function buildAssetHistory(logs: readonly AssetLog[], assetId: string): AssetHistoryItem[] {
  const items: AssetHistoryItem[] = []
  for (const log of logs) {
    if (log.assetId !== assetId) continue
    const title = TITLE[log.type]
    if (!title) continue

    const note = readableAssetText(log.description)
    const base = { id: log.id, type: log.type, title, createdAt: log.createdAt }

    if (log.type === 'balance_changed') {
      const from = readableAmount(log.previousBalance)
      const to = readableAmount(log.newBalance)
      if (from === null || to === null) continue
      items.push({ ...base, from, to, note: note || undefined })
    } else if (log.type === 'created') {
      // 설명은 "자산 '이름' 추가"라 제목과 겹친다. 시작 잔액만 보인다
      const to = readableAmount(log.newBalance)
      items.push({ ...base, to: to ?? undefined })
    } else {
      // 정보 수정·비활성화 등의 설명은 제목과 겹치는 정형 문장이라 보이지 않는다
      items.push(base)
    }
  }
  return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}
