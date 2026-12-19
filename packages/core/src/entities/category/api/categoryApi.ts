import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../../firebase/config'
import {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  ASSET_CATEGORIES,
} from '../../../config/categories'
import type { LedgerCategories, CategoryMap, CategoryType } from '../model/types'

export const CATEGORIES_COLLECTION = 'categories'

function cloneCategoryConst(constant: Record<string, readonly string[]>): CategoryMap {
  return Object.fromEntries(Object.entries(constant).map(([key, values]) => [key, [...values]]))
}

export function getDefaultCategories(): LedgerCategories {
  return {
    income: cloneCategoryConst(INCOME_CATEGORIES),
    expense: cloneCategoryConst(EXPENSE_CATEGORIES),
    payment: cloneCategoryConst(PAYMENT_METHODS),
    asset: cloneCategoryConst(ASSET_CATEGORIES),
  }
}

export function getEmptyCategories(): LedgerCategories {
  return {
    income: {},
    expense: {},
    payment: {},
    asset: {},
  }
}

function getCategoryDocRef(ledgerId: string) {
  return doc(db, CATEGORIES_COLLECTION, ledgerId)
}

function normalizeCategoryMap(source: unknown): CategoryMap {
  if (!source || typeof source !== 'object') {
    return {}
  }

  const normalized: CategoryMap = {}
  Object.entries(source as Record<string, unknown>).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      normalized[key] = [...value]
    }
  })

  return normalized
}

export function parseCategoriesDoc(data: unknown): LedgerCategories {
  if (!data || typeof data !== 'object') {
    return getEmptyCategories()
  }

  const record = data as Record<string, unknown>
  return {
    income: normalizeCategoryMap(record.income),
    expense: normalizeCategoryMap(record.expense),
    payment: normalizeCategoryMap(record.payment),
    asset: normalizeCategoryMap(record.asset),
  }
}

export async function ensureDefaultCategories(ledgerId: string) {
  const ref = getCategoryDocRef(ledgerId)
  const snapshot = await getDoc(ref)

  if (!snapshot.exists()) {
    const defaults = getDefaultCategories()
    await setDoc(ref, {
      ...defaults,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }
}

/**
 * 한 종류(income/expense/payment/asset)의 카테고리 맵을 통째로 바꾼다. 쓰기 1회.
 *
 * merge: true는 중첩 맵을 깊게 합쳐 지운 대분류 키가 남으므로 쓰지 않는다.
 * mergeFields는 지정한 필드 경로의 값만 그대로 교체하고(하위 키 포함) 나머지 필드는 둔다.
 * 문서가 없으면 만든다. 예전처럼 deleteField 쓰기와 새 값 쓰기를 나누면
 * 두 번째 쓰기가 실패했을 때 그 종류의 맵이 통째로 사라진다
 */
export async function setCategoryGroup(ledgerId: string, type: CategoryType, data: CategoryMap) {
  await setDoc(
    getCategoryDocRef(ledgerId),
    {
      [type]: data,
      updatedAt: serverTimestamp(),
    },
    { mergeFields: [type, 'updatedAt'] }
  )
}
