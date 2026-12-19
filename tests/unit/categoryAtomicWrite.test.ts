import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))

import { setCategoryGroup } from '@vibe/core/entities/category/api/categoryApi'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'

const L = 'ledger1'
const path = `categories/${L}`
const store = () => useCategoryStore.getState()

beforeEach(() => {
  fakeDb.reset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  useCategoryStore.setState({ categories: {}, loading: {}, lastFetched: {}, error: null })
  fakeDb.seed(path, {
    income: { 급여: ['월급'] },
    expense: { 식비: ['점심', '저녁'], 교통: ['버스'] },
    payment: { 카드: ['신용'] },
    asset: {},
    createdAt: 'C',
  })
})

describe('setCategoryGroup: 종류 맵을 쓰기 1회로 교체', () => {
  it('쓰기 1회로 해당 종류만 바꾸고 다른 종류·createdAt은 그대로 둔다', async () => {
    await setCategoryGroup(L, 'expense', { 식비: ['점심'] })
    const saved = fakeDb.get(path)!
    expect(fakeDb.writes).toBe(1)
    expect(saved.expense).toEqual({ 식비: ['점심'] })
    expect(saved.income).toEqual({ 급여: ['월급'] })
    expect(saved.payment).toEqual({ 카드: ['신용'] })
    expect(saved.createdAt).toBe('C')
    expect(saved.updatedAt).toBeInstanceOf(Date)
  })

  it('문서가 없으면 만든다', async () => {
    fakeDb.reset()
    await setCategoryGroup(L, 'income', { 급여: [] })
    expect(fakeDb.writes).toBe(1)
    expect(fakeDb.get(path)!.income).toEqual({ 급여: [] })
  })

  it('쓰기가 실패하면 기존 맵이 그대로 남는다', async () => {
    fakeDb.failNextSetDoc = new Error('permission-denied')
    await expect(setCategoryGroup(L, 'expense', {})).rejects.toThrow('permission-denied')
    expect(fakeDb.get(path)!.expense).toEqual({ 식비: ['점심', '저녁'], 교통: ['버스'] })
  })
})

describe('카테고리 store 쓰기 → 저장값', () => {
  beforeEach(async () => {
    await store().fetchCategories(L)
    fakeDb.writes = 0
  })

  it('대분류 삭제: 지운 키가 저장값에 남지 않는다', async () => {
    await store().deleteCategory1(L, 'expense', '교통')
    expect(fakeDb.writes).toBe(1)
    expect(fakeDb.get(path)!.expense).toEqual({ 식비: ['점심', '저녁'] })
  })

  it('대분류 이름 변경: 옛 키는 사라지고 소분류는 새 키로 옮겨진다', async () => {
    await store().updateCategory1(L, 'expense', '식비', '외식')
    expect(fakeDb.writes).toBe(1)
    expect(fakeDb.get(path)!.expense).toEqual({ 교통: ['버스'], 외식: ['점심', '저녁'] })
  })

  it('소분류 삭제·추가가 저장값에 반영된다', async () => {
    await store().deleteCategory2(L, 'expense', '식비', '저녁')
    await store().addCategory2(L, 'expense', '교통', '지하철')
    expect(fakeDb.get(path)!.expense).toEqual({ 식비: ['점심'], 교통: ['버스', '지하철'] })
  })

  it('쓰기가 실패하면 서버 값과 캐시 모두 그대로다', async () => {
    fakeDb.failNextSetDoc = new Error('network')
    await expect(store().deleteCategory1(L, 'expense', '교통')).rejects.toThrow('network')
    expect(fakeDb.get(path)!.expense).toEqual({ 식비: ['점심', '저녁'], 교통: ['버스'] })
    expect(store().categories[L].expense).toEqual({ 식비: ['점심', '저녁'], 교통: ['버스'] })
  })
})
