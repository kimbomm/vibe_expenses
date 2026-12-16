import { describe, expect, it } from 'vitest'
import { CATEGORY_COLOR_COUNT, getCategoryColor } from '@vibe/core/lib/utils/categoryColor'

describe('getCategoryColor', () => {
  it('같은 이름은 항상 같은 색이다', () => {
    for (const name of ['식비', '교통', '월급', 'Food', '']) {
      expect(getCategoryColor(name)).toBe(getCategoryColor(name))
    }
  })

  it('항상 chart-1~6 중 하나다', () => {
    const names = Array.from({ length: 500 }, (_, i) => `카테고리${i}`)
    for (const name of names) {
      const c = getCategoryColor(name)
      expect(c.index).toBeGreaterThanOrEqual(1)
      expect(c.index).toBeLessThanOrEqual(CATEGORY_COLOR_COUNT)
      expect(c.cssVar).toBe(`var(--chart-${c.index})`)
      expect(c.bgClass).toBe(`bg-chart-${c.index}`)
    }
  })

  it('이름이 다양하면 6색이 모두 쓰인다', () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => getCategoryColor(`c${i}`).index))
    expect(used.size).toBe(CATEGORY_COLOR_COUNT)
  })

  it('앞뒤 공백은 무시한다', () => {
    expect(getCategoryColor(' 식비 ')).toBe(getCategoryColor('식비'))
  })
})
