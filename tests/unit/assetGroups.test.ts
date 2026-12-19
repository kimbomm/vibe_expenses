import { describe, expect, it, vi } from 'vitest'

// 부채 판별(lib/utils/asset)이 기본 카테고리 API를 거쳐 Firebase 설정을 읽으므로 막아 둔다
vi.mock('@vibe/core/firebase/config', () => ({ db: {} }))
import {
  activeAssets,
  groupAssets,
  summarizeAssets,
} from '@vibe/core/entities/asset/lib/assetGroups'
import type { Asset } from '@vibe/core/entities/asset/model/types'

let seq = 0
const asset = (partial: Partial<Asset>): Asset => ({
  id: `a${seq++}`,
  ledgerId: 'l1',
  name: '자산',
  category1: '은행',
  category2: '입출금',
  balance: 0,
  currency: 'KRW',
  isActive: true,
  createdAt: new Date(2026, 0, 1),
  updatedAt: new Date(2026, 0, 1),
  createdBy: 'u1',
  ...partial,
})

const categories = { 현금: ['지갑'], 은행: ['입출금'], 투자: ['주식'], 부채: ['카드'] }

describe('summarizeAssets', () => {
  it('활성 자산만 센다. 부채는 빼서 순자산을 만든다', () => {
    const list = [
      asset({ balance: 1_000 }),
      asset({ category1: '투자', balance: 500 }),
      asset({ category1: '부채', balance: 300 }),
      asset({ balance: 99_999, isActive: false }),
    ]
    expect(summarizeAssets(list, categories)).toEqual({
      assets: 1_500,
      liabilities: 300,
      net: 1_200,
      count: 3,
      unreadableCount: 0,
    })
  })

  it('금액은 절댓값(옛 데이터의 음수 잔액)', () => {
    expect(summarizeAssets([asset({ balance: -700 })], categories).assets).toBe(700)
  })

  it('비어 있으면 모두 0', () => {
    expect(summarizeAssets([], categories)).toEqual({
      assets: 0,
      liabilities: 0,
      net: 0,
      count: 0,
      unreadableCount: 0,
    })
  })

  it('비활성 자산은 목록에서도 빠진다', () => {
    const list = [asset({ isActive: false }), asset({})]
    expect(activeAssets(list)).toHaveLength(1)
  })
})

describe('groupAssets', () => {
  it('자산 그룹이 카테고리 순서대로, 부채 그룹이 마지막', () => {
    const list = [
      asset({ category1: '부채', balance: 10 }),
      asset({ category1: '투자', balance: 5 }),
      asset({ category1: '현금', balance: 1 }),
    ]
    const groups = groupAssets(list, categories)
    expect(groups.map((g) => g.category1)).toEqual(['현금', '투자', '부채'])
    expect(groups.map((g) => g.isLiability)).toEqual([false, false, true])
  })

  it('그룹 합계와 행은 금액 큰 순서', () => {
    const list = [
      asset({ name: 'b', balance: 100 }),
      asset({ name: 'a', balance: 300 }),
      asset({ name: 'c', balance: 100 }),
    ]
    const [group] = groupAssets(list, categories)
    expect(group.total).toBe(500)
    expect(group.items.map((a) => a.name)).toEqual(['a', 'b', 'c'])
  })

  it('카테고리에 없는 대분류도 그룹이 된다(자산 그룹 맨 뒤)', () => {
    const groups = groupAssets(
      [asset({ category1: '기타' }), asset({ category1: '현금' })],
      categories
    )
    expect(groups.map((g) => g.category1)).toEqual(['현금', '기타'])
  })

  it('비활성만 있는 그룹은 만들지 않는다', () => {
    expect(groupAssets([asset({ isActive: false })], categories)).toEqual([])
  })
})
