import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import { useCategoryStore, CATEGORY_CACHE_TTL_MS } from '@vibe/core/entities/category/model/store'

const A = 'ledgerA'
const B = 'ledgerB'
const store = () => useCategoryStore.getState()

beforeEach(() => {
  fakeDb.reset()
  vi.useRealTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  useCategoryStore.setState({ categories: {}, loading: {}, lastFetched: {}, error: null })
  fakeDb.seed(`categories/${A}`, {
    income: {},
    expense: { 식비: ['점심'] },
    payment: {},
    asset: {},
  })
  fakeDb.seed(`categories/${B}`, {
    income: {},
    expense: { 교통: ['버스'] },
    payment: {},
    asset: {},
  })
})

describe('카테고리 미리 불러오기와 lastFetched 캐시', () => {
  it('처음 고른 가계부는 1회 읽고, 같은 가계부 재진입은 읽지 않는다', async () => {
    await store().fetchCategories(A)
    expect(fakeDb.reads).toBe(1)
    expect(store().categories[A].expense).toEqual({ 식비: ['점심'] })

    // 다른 가계부로 갔다가 돌아오기 + 입력 폼·검색 화면이 각각 다시 부르는 경우
    await store().fetchCategories(B)
    await store().fetchCategories(A)
    await store().fetchCategories(A)
    await store().fetchCategories(B)
    expect(fakeDb.reads).toBe(2) // A 1회 + B 1회
  })

  it('prefetchCategories도 같은 캐시를 쓴다', async () => {
    store().prefetchCategories(A)
    await vi.waitFor(() => expect(store().categories[A]).toBeDefined())
    store().prefetchCategories(A)
    await store().fetchCategories(A)
    expect(fakeDb.reads).toBe(1)
  })

  it('force면 캐시가 있어도 다시 읽는다(가져오기 후)', async () => {
    await store().fetchCategories(A)
    await store().fetchCategories(A, { force: true })
    expect(fakeDb.reads).toBe(2)
  })

  it('유지 시간이 지나면 다시 읽는다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 1, 0, 0, 0))
    await store().fetchCategories(A)
    vi.setSystemTime(new Date(Date.now() + CATEGORY_CACHE_TTL_MS - 1))
    await store().fetchCategories(A)
    expect(fakeDb.reads).toBe(1)
    vi.setSystemTime(new Date(Date.now() + 2))
    await store().fetchCategories(A)
    expect(fakeDb.reads).toBe(2)
    vi.useRealTimers()
  })

  it('조회에 실패하면 캐시로 남지 않아 다음에 다시 시도한다', async () => {
    const mod = await import('firebase/firestore')
    vi.spyOn(mod, 'getDoc').mockRejectedValueOnce(new Error('permission-denied'))
    await store().fetchCategories(A)
    expect(store().categories[A]).toBeUndefined()
    await store().fetchCategories(A)
    expect(store().categories[A]).toBeDefined()
  })

  it('이 기기에서 바꾼 카테고리는 다시 읽지 않아도 캐시에 반영된다', async () => {
    await store().fetchCategories(A)
    await store().addCategory1(A, 'expense', '카페')
    await store().fetchCategories(A)
    expect(fakeDb.reads).toBe(1)
    expect(Object.keys(store().categories[A].expense)).toContain('카페')
  })
})
