import { getCategoryColor, type CategoryColor } from '../../../lib/utils/categoryColor'
import { isLiabilityCategory } from '../../../lib/utils/asset'
import type { CategoryMap, CategoryType } from '../../../types'

/** 화면의 종류 전환에 쓰는 순서와 이름(코드의 CategoryType 4개) */
export const CATEGORY_TYPE_OPTIONS: ReadonlyArray<{ type: CategoryType; label: string }> = [
  { type: 'expense', label: '지출' },
  { type: 'income', label: '수입' },
  { type: 'payment', label: '결제수단' },
  { type: 'asset', label: '자산' },
]

export const CATEGORY_NAME_MESSAGES = {
  empty: '이름을 입력해 주세요',
  duplicate: '이미 있는 이름이에요',
} as const

export const LIABILITY_LOCK_REASON =
  '부채 대분류는 자산 화면과 연결되어 있어 이름을 바꾸거나 삭제할 수 없어요. 소분류는 바꿀 수 있어요'

export const VIEWER_DENIED_MESSAGE = '카테고리를 바꿀 권한이 없어요'

/**
 * 이름 검사. 통과하면 null, 아니면 칸 아래에 보일 문구.
 * 앞뒤 공백은 무시하고, `exclude`(이름을 바꾸는 자기 자신)는 중복으로 보지 않는다.
 */
export function validateCategoryName(
  name: string,
  existing: readonly string[],
  exclude?: string
): string | null {
  const trimmed = name.trim()
  if (!trimmed) return CATEGORY_NAME_MESSAGES.empty
  if (existing.some((n) => n !== exclude && n === trimmed)) return CATEGORY_NAME_MESSAGES.duplicate
  return null
}

/** 부채 대분류인지(자산 종류에서만). 수정·삭제를 잠근다 */
export function isLockedGroup(type: CategoryType, name: string, map: CategoryMap): boolean {
  return type === 'asset' && isLiabilityCategory(name, map)
}

export interface CategoryGroupView {
  name: string
  color: CategoryColor
  subcategories: Array<{ name: string; color: CategoryColor }>
  /** 부채 대분류: 이름 변경·삭제 불가 */
  locked: boolean
  /** 잠긴 이유(잠기지 않았으면 null) */
  lockReason: string | null
}

export function buildGroups(type: CategoryType, map: CategoryMap): CategoryGroupView[] {
  return Object.entries(map).map(([name, subs]) => {
    const locked = isLockedGroup(type, name, map)
    return {
      name,
      color: getCategoryColor(name),
      subcategories: subs.map((s) => ({ name: s, color: getCategoryColor(s) })),
      locked,
      lockReason: locked ? LIABILITY_LOCK_REASON : null,
    }
  })
}
