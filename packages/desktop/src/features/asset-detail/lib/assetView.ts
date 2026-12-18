import { isEncrypted } from '@vibe/core/crypto/encryption'
import { isLiabilityCategory } from '@vibe/core/lib/utils/asset'
import type { Asset, AssetLog, AssetLogType, CategoryMap } from '@vibe/core/types'

/**
 * PC 자산 화면의 표시용 순수 로직(그룹·합계, 변동 이력 정리). 화면과 무관하다.
 * 모바일이 core에 같은 로직을 만들면 이 파일을 core 것으로 바꾼다.
 */

export interface AssetGroup {
  category1: string
  liability: boolean
  total: number
  assets: Asset[]
}

export interface AssetOverview {
  groups: AssetGroup[]
  assetsTotal: number
  liabilitiesTotal: number
  net: number
  count: number
}

/**
 * 활성 자산을 대분류별로 묶는다. 자산 그룹이 먼저, 부채 그룹이 맨 아래.
 * 그룹 안 순서는 잔액이 큰 순, 그룹 순서는 가계부 카테고리 순서를 따른다(없는 대분류는 뒤).
 * 합계는 홈 순자산(useNetWorthSummary)과 같은 규칙: 활성 자산만, 금액은 절댓값, 부채는 빼기
 */
export function buildAssetOverview(assets: Asset[], assetCategories?: CategoryMap): AssetOverview {
  const active = assets.filter((a) => a.isActive)
  const order = Object.keys(assetCategories ?? {})
  const byCategory = new Map<string, Asset[]>()
  for (const asset of active) {
    byCategory.set(asset.category1, [...(byCategory.get(asset.category1) ?? []), asset])
  }
  const rank = (name: string) => {
    const index = order.indexOf(name)
    return index === -1 ? order.length : index
  }
  const groups: AssetGroup[] = [...byCategory.entries()]
    .map(([category1, list]) => ({
      category1,
      liability: isLiabilityCategory(category1, assetCategories),
      total: list.reduce((sum, a) => sum + Math.abs(a.balance), 0),
      assets: [...list].sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance)),
    }))
    .sort(
      (a, b) =>
        Number(a.liability) - Number(b.liability) ||
        rank(a.category1) - rank(b.category1) ||
        a.category1.localeCompare(b.category1, 'ko')
    )
  const assetsTotal = groups.filter((g) => !g.liability).reduce((s, g) => s + g.total, 0)
  const liabilitiesTotal = groups.filter((g) => g.liability).reduce((s, g) => s + g.total, 0)
  return {
    groups,
    assetsTotal,
    liabilitiesTotal,
    net: assetsTotal - liabilitiesTotal,
    count: active.length,
  }
}

const LOG_LABEL: Record<AssetLogType, string> = {
  created: '자산 추가',
  updated: '정보 수정',
  balance_changed: '잔액 변경',
  deactivated: '비활성화',
  reactivated: '재활성화',
}

export interface VisibleAssetLog {
  id: string
  label: string
  createdAt: Date
  /** 잔액 변경에서 앞뒤 값이 모두 숫자일 때만 */
  change?: { from: number; to: number }
  /** 사용자가 입력한 설명(잔액 변경 메모). 읽을 수 없는 값이면 없다 */
  note?: string
}

/**
 * 문장 안에 복호화되지 않은 암호문 조각이 남아 있는지. 복호화에 실패하면 암호문이 그대로 돌아오고
 * 옛 이력은 "자산 '<암호문>' 추가"처럼 문장 속에 암호문이 섞여 있다(D4).
 */
export function containsCiphertext(text: string): boolean {
  return text.split(/\s+/).some((token) => {
    const stripped = token.replace(/^['"]|['"]$/g, '')
    return stripped.length > 0 && isEncrypted(stripped)
  })
}

function isPlainNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/**
 * 한 자산의 변동 이력을 화면에 보일 수 있는 것만 골라 최신순으로 돌려준다.
 * 추가·정보 수정은 문장에 이름이 섞여 있어 고정 문구만 쓰고, 잔액 변경은 입력한 메모만 보인다.
 * 암호문이 섞인 값은 화면에 내지 않는다.
 */
export function toVisibleLogs(logs: AssetLog[], assetId: string): VisibleAssetLog[] {
  return logs
    .filter((log) => log.assetId === assetId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((log) => {
      const visible: VisibleAssetLog = {
        id: log.id,
        label: LOG_LABEL[log.type] ?? '변경',
        createdAt: log.createdAt,
      }
      if (log.type === 'balance_changed') {
        if (isPlainNumber(log.previousBalance) && isPlainNumber(log.newBalance)) {
          visible.change = { from: log.previousBalance, to: log.newBalance }
        }
        const note = log.description?.trim()
        if (note && !containsCiphertext(note)) visible.note = note
      }
      return visible
    })
}
