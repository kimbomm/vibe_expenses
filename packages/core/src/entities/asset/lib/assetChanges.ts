import type { Asset } from '../model/types'

/** 사용자가 고칠 수 있는 자산 필드 (이 필드만 비교·저장한다) */
const EDITABLE_FIELDS = [
  'name',
  'category1',
  'category2',
  'balance',
  'currency',
  'memo',
  'isActive',
] as const

type EditableField = (typeof EDITABLE_FIELDS)[number]
export type AssetChanges = Partial<Pick<Asset, EditableField>>

function normalize(field: EditableField, value: unknown): unknown {
  if (field === 'balance') return value === undefined || value === null ? value : Number(value)
  if (field === 'memo') return value ?? ''
  return value
}

/**
 * 입력값 중 현재 자산과 실제로 다른 필드만 고른다.
 *
 * 비교는 **복호화한 현재 값**과 **평문 입력값**으로 한다. 암호문은 저장할 때마다 IV가 새로
 * 만들어져 같은 값도 매번 달라지므로 암호문끼리 비교하면 항상 "바뀜"으로 나온다.
 * undefined인 입력은 "건드리지 않음"으로 보고 제외한다. 메모는 빈 문자열과 없음을 같게 본다.
 */
export function pickChangedAssetFields(current: Asset, input: Partial<Asset>): AssetChanges {
  const changes: Record<string, unknown> = {}
  for (const field of EDITABLE_FIELDS) {
    if (!(field in input) || input[field] === undefined) continue
    if (normalize(field, input[field]) !== normalize(field, current[field])) {
      changes[field] = input[field]
    }
  }
  return changes as AssetChanges
}
