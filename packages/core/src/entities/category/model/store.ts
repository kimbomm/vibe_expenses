import { create } from 'zustand'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../../../firebase/config'
import type { LedgerCategories, CategoryType, CategoryMap } from './types'
import { CATEGORIES_COLLECTION, parseCategoriesDoc, setCategoryGroup } from '../api/categoryApi'
import { isLiabilityCategory } from '../../../lib/utils/asset'

interface CategoryState {
  categories: Record<string, LedgerCategories>
  loading: Record<string, boolean>
  error: string | null
  lastFetched: Record<string, number> // ledgerId -> timestamp
  /**
   * 카테고리 조회. 같은 가계부를 CATEGORY_CACHE_TTL_MS 안에 다시 부르면 읽지 않는다.
   * 이 기기에서 바꾼 카테고리는 저장과 함께 캐시에 반영되므로 다시 읽을 필요가 없다.
   * 가져오기처럼 서버 값을 꼭 다시 읽어야 하면 force를 쓴다
   */
  fetchCategories: (ledgerId: string, options?: { force?: boolean }) => Promise<void>
  /** 가계부를 고르면 미리 불러온다(캐시가 살아 있으면 읽지 않음) */
  prefetchCategories: (ledgerId: string) => void
  addCategory1: (ledgerId: string, type: CategoryType, name: string) => Promise<void>
  updateCategory1: (
    ledgerId: string,
    type: CategoryType,
    oldName: string,
    newName: string
  ) => Promise<void>
  deleteCategory1: (ledgerId: string, type: CategoryType, name: string) => Promise<void>
  addCategory2: (
    ledgerId: string,
    type: CategoryType,
    category1: string,
    name: string
  ) => Promise<void>
  updateCategory2: (
    ledgerId: string,
    type: CategoryType,
    category1: string,
    oldName: string,
    newName: string
  ) => Promise<void>
  deleteCategory2: (
    ledgerId: string,
    type: CategoryType,
    category1: string,
    name: string
  ) => Promise<void>
  updateCategoryGroup: (
    ledgerId: string,
    type: CategoryType,
    updater: (map: CategoryMap) => CategoryMap
  ) => Promise<void>
}

/** 카테고리 캐시 유지 시간. 다른 멤버가 바꾼 카테고리는 이 시간이 지나야 보인다 */
export const CATEGORY_CACHE_TTL_MS = 10 * 60 * 1000

function getInitialLedgerCategories(): LedgerCategories {
  return {
    income: {},
    expense: {},
    payment: {},
    asset: {},
  }
}

function cloneCategoryMap(map: CategoryMap): CategoryMap {
  return Object.fromEntries(Object.entries(map).map(([key, values]) => [key, [...values]]))
}

function getTypeKey(type: CategoryType): keyof LedgerCategories {
  return type
}

export const useCategoryStore = create<CategoryState>((set, get) => ({
  categories: {},
  loading: {},
  error: null,
  lastFetched: {},

  fetchCategories: async (ledgerId: string, options?: { force?: boolean }) => {
    if (!ledgerId) return

    // 이미 로딩 중이면 스킵
    const { loading, categories, lastFetched } = get()
    if (loading[ledgerId]) return

    // 캐시가 살아 있으면 다시 읽지 않는다
    const fetchedAt = lastFetched[ledgerId]
    if (
      !options?.force &&
      categories[ledgerId] &&
      fetchedAt !== undefined &&
      Date.now() - fetchedAt < CATEGORY_CACHE_TTL_MS
    ) {
      return
    }

    set((state) => ({
      loading: { ...state.loading, [ledgerId]: true },
      error: null,
    }))

    try {
      const docRef = doc(db, CATEGORIES_COLLECTION, ledgerId)
      const snapshot = await getDoc(docRef)

      if (snapshot.exists()) {
        const categories = parseCategoriesDoc(snapshot.data())
        set((state) => ({
          categories: { ...state.categories, [ledgerId]: categories },
          loading: { ...state.loading, [ledgerId]: false },
          lastFetched: { ...state.lastFetched, [ledgerId]: Date.now() },
          error: null,
        }))
      } else {
        set((state) => ({
          categories: { ...state.categories, [ledgerId]: getInitialLedgerCategories() },
          loading: { ...state.loading, [ledgerId]: false },
          lastFetched: { ...state.lastFetched, [ledgerId]: Date.now() },
          error: null,
        }))
      }
    } catch (error) {
      console.error('카테고리 조회 실패:', error)
      set((state) => ({
        loading: { ...state.loading, [ledgerId]: false },
        error: error instanceof Error ? error.message : '카테고리 조회 실패',
      }))
    }
  },

  prefetchCategories: (ledgerId: string) => {
    if (!ledgerId) return
    void get().fetchCategories(ledgerId)
  },

  addCategory1: async (ledgerId, type, name) => {
    if (!name.trim()) return
    const trimmed = name.trim()

    await get().updateCategoryGroup(ledgerId, type, (current) => ({
      ...current,
      [trimmed]: [],
    }))
  },

  updateCategory1: async (ledgerId, type, oldName, newName) => {
    if (!newName.trim() || oldName === newName.trim()) return

    // 부채 카테고리 수정 방지
    if (type === 'asset') {
      const state = get()
      const ledgerCategories = state.categories[ledgerId] || getInitialLedgerCategories()
      const assetCategories = ledgerCategories.asset || {}

      if (isLiabilityCategory(oldName, assetCategories)) {
        throw new Error('부채 카테고리는 수정할 수 없습니다.')
      }
    }

    const trimmed = newName.trim()

    await get().updateCategoryGroup(ledgerId, type, (current) => {
      if (!current[oldName]) return current
      const { [oldName]: target, ...rest } = current
      return { ...rest, [trimmed]: target }
    })
  },

  deleteCategory1: async (ledgerId, type, name) => {
    // 부채 카테고리 삭제 방지
    if (type === 'asset') {
      const state = get()
      const ledgerCategories = state.categories[ledgerId] || getInitialLedgerCategories()
      const assetCategories = ledgerCategories.asset || {}

      if (isLiabilityCategory(name, assetCategories)) {
        throw new Error('부채 카테고리는 삭제할 수 없습니다.')
      }
    }

    await get().updateCategoryGroup(ledgerId, type, (current) => {
      const rest = { ...current }
      delete rest[name]
      return rest
    })
  },

  addCategory2: async (ledgerId, type, category1, name) => {
    if (!name.trim()) return
    const trimmed = name.trim()

    await get().updateCategoryGroup(ledgerId, type, (current) => {
      const list = current[category1] || []
      if (list.includes(trimmed)) {
        return current
      }
      return {
        ...current,
        [category1]: [...list, trimmed],
      }
    })
  },

  updateCategory2: async (ledgerId, type, category1, oldName, newName) => {
    if (!newName.trim() || oldName === newName.trim()) return
    const trimmed = newName.trim()

    await get().updateCategoryGroup(ledgerId, type, (current) => {
      const list = current[category1] || []
      const index = list.indexOf(oldName)
      if (index === -1) return current
      const nextList = [...list]
      nextList[index] = trimmed
      return {
        ...current,
        [category1]: nextList,
      }
    })
  },

  deleteCategory2: async (ledgerId, type, category1, name) => {
    await get().updateCategoryGroup(ledgerId, type, (current) => {
      const list = current[category1] || []
      const nextList = list.filter((item) => item !== name)
      return {
        ...current,
        [category1]: nextList,
      }
    })
  },

  updateCategoryGroup: async (
    ledgerId: string,
    type: CategoryType,
    updater: (map: CategoryMap) => CategoryMap
  ) => {
    const state = get()
    const ledgerCategories = state.categories[ledgerId] || getInitialLedgerCategories()
    const typeKey = getTypeKey(type)
    const currentMap = ledgerCategories[typeKey] || {}
    const nextMap = updater(cloneCategoryMap(currentMap))

    // Firestore에 저장
    await setCategoryGroup(ledgerId, type, nextMap)

    // Store 상태 업데이트
    set((state) => ({
      categories: {
        ...state.categories,
        [ledgerId]: {
          ...(state.categories[ledgerId] || getInitialLedgerCategories()),
          [typeKey]: nextMap,
        },
      },
    }))
  },
}))
