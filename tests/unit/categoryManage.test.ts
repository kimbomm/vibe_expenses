import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './helpers/fakeFirestore'

vi.mock(
  'firebase/firestore',
  async () => (await import('./helpers/fakeFirestore')).fakeFirestoreModule
)
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))
// 훅을 렌더러 없이 직접 호출하기 위한 최소 react 대체
vi.mock('react', () => ({
  useState: (v: unknown) => [v, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useMemo: (fn: () => unknown) => fn(),
}))
// zustand 훅은 실제 react를 쓰므로, 렌더러 없이 호출되게 selector만 getState에 적용한다
vi.mock('@vibe/core/entities/category/model/store', async (orig) => {
  const mod = await orig<typeof import('@vibe/core/entities/category/model/store')>()
  const real = mod.useCategoryStore
  const hook = Object.assign(
    (sel: (s: ReturnType<typeof real.getState>) => unknown) => sel(real.getState()),
    real
  )
  return { ...mod, useCategoryStore: hook }
})
const permission = { canEdit: true }
vi.mock('@vibe/core/hooks/useLedgerPermission', () => ({
  useLedgerPermission: () => permission,
}))

import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import { useCategoryManage } from '@vibe/core/features/category-manage/model/useCategoryManage'
import {
  CATEGORY_NAME_MESSAGES,
  LIABILITY_LOCK_REASON,
  validateCategoryName,
  buildGroups,
} from '@vibe/core/features/category-manage/lib/categoryRules'

const L = 'ledger1'
const doc = () => fakeDb.get(`categories/${L}`)

beforeEach(() => {
  fakeDb.reset()
  permission.canEdit = true
  useCategoryStore.setState({ categories: {}, loading: {}, lastFetched: {}, error: null })
  const data = {
    income: {},
    expense: { 식비: ['점심', '저녁'], 교통: ['버스'] },
    payment: {},
    asset: { 현금: ['지갑'], 부채: ['신용카드', '대출', '할부', '기타 부채'] },
  }
  fakeDb.seed(`categories/${L}`, data)
  useCategoryStore.setState({
    categories: { [L]: structuredClone(data) },
    lastFetched: { [L]: Date.now() },
  })
})

describe('이름 검증', () => {
  it('공백만 있으면 비어 있음 문구', () => {
    expect(validateCategoryName('   ', ['a'])).toBe(CATEGORY_NAME_MESSAGES.empty)
  })
  it('앞뒤 공백을 무시한 중복', () => {
    expect(validateCategoryName(' 식비 ', ['식비'])).toBe(CATEGORY_NAME_MESSAGES.duplicate)
  })
  it('자기 이름으로 변경은 중복 아님', () => {
    expect(validateCategoryName('식비', ['식비'], '식비')).toBeNull()
  })
  it('훅: 대분류는 종류 안, 소분류는 같은 대분류 안에서만 중복', async () => {
    const h = useCategoryManage(L, 'expense')
    expect(h.validateGroupName('식비')).toBe(CATEGORY_NAME_MESSAGES.duplicate)
    expect(h.validateSubName('식비', '점심')).toBe(CATEGORY_NAME_MESSAGES.duplicate)
    expect(h.validateSubName('교통', '점심')).toBeNull()
    expect((await h.addGroup('식비')).ok).toBe(false)
    expect(doc()!.expense.식비).toEqual(['점심', '저녁']) // 중복이 기존 소분류를 덮지 않음
  })
})

describe('부채 잠금', () => {
  it('자산의 부채 대분류는 수정·삭제 불가, 이유를 준다', async () => {
    const h = useCategoryManage(L, 'asset')
    expect(h.getLockReason('부채')).toBe(LIABILITY_LOCK_REASON)
    expect(h.getLockReason('현금')).toBeNull()
    const groups = buildGroups('asset', useCategoryStore.getState().categories[L].asset)
    expect(groups.find((g) => g.name === '부채')?.locked).toBe(true)
    expect(await h.renameGroup('부채', '빚')).toEqual({ ok: false, message: LIABILITY_LOCK_REASON })
    expect(await h.deleteGroup('부채')).toEqual({ ok: false, message: LIABILITY_LOCK_REASON })
    expect(doc()!.asset.부채).toBeDefined()
    expect(fakeDb.writes).toBe(0)
  })
  it('부채 대분류 안의 소분류는 추가·이름 변경·삭제할 수 있다', async () => {
    const h = useCategoryManage(L, 'asset')
    expect((await h.addSub('부채', '전세 대출')).ok).toBe(true)
    expect((await h.renameSub('부채', '할부', '카드 할부')).ok).toBe(true)
    expect((await h.deleteSub('부채', '기타 부채')).ok).toBe(true)
    expect(doc()!.asset.부채).toEqual(
      expect.arrayContaining(['신용카드', '대출', '카드 할부', '전세 대출'])
    )
    expect(doc()!.asset.부채).not.toContain('기타 부채')
  })
  it('다른 종류의 같은 이름은 잠그지 않는다', () => {
    expect(useCategoryManage(L, 'expense').getLockReason('부채')).toBeNull()
  })
})

describe('viewer 가드', () => {
  it('쓰기 함수는 저장 없이 실패 결과', async () => {
    permission.canEdit = false
    const h = useCategoryManage(L, 'expense')
    expect(h.canEdit).toBe(false)
    for (const r of [
      await h.addGroup('새'),
      await h.renameGroup('식비', '밥'),
      await h.deleteGroup('식비'),
      await h.addSub('식비', '간식'),
      await h.renameSub('식비', '점심', '런치'),
      await h.deleteSub('식비', '점심'),
    ]) {
      expect(r.ok).toBe(false)
    }
    expect(fakeDb.writes).toBe(0)
    expect(doc()!.expense.식비).toEqual(['점심', '저녁'])
  })
})

describe('쓰기 동작', () => {
  it('대분류 삭제는 하위 소분류도 함께 지운다', async () => {
    const r = await useCategoryManage(L, 'expense').deleteGroup('식비')
    expect(r.ok).toBe(true)
    expect(doc()!.expense).toEqual({ 교통: ['버스'] })
  })
  it('추가·이름 변경·소분류 삭제, 읽기 0회', async () => {
    const h = useCategoryManage(L, 'expense')
    await h.addGroup(' 문화 ')
    await h.renameSub('식비', '점심', '런치')
    await h.deleteSub('식비', '저녁')
    expect(doc()!.expense).toEqual({ 식비: ['런치'], 교통: ['버스'], 문화: [] })
    expect(fakeDb.reads).toBe(0)
  })
  it('저장 실패는 메시지로 돌려준다(throw 없음)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const spy = vi
      .spyOn(useCategoryStore.getState(), 'addCategory1')
      .mockRejectedValue(new Error('x'))
    const r = await useCategoryManage(L, 'expense').addGroup('새')
    expect(r.ok).toBe(false)
    spy.mockRestore()
  })
})
