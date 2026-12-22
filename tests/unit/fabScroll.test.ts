import { describe, expect, it } from 'vitest'
import { stepFabScroll } from '../../packages/ui-mobile/src/internal/fabScroll'

describe('stepFabScroll', () => {
  it('첫 이벤트는 기준만 잡고, 이어서 내려가면 숨긴다', () => {
    const first = stepFabScroll(null, 20, 1000)
    expect(first).toEqual({ hidden: null, anchor: 20 })
    expect(stepFabScroll(first.anchor, 40, 1000)).toEqual({ hidden: true, anchor: 40 })
  })

  it('작은 움직임은 무시한다', () => {
    expect(stepFabScroll(100, 105, 1000)).toEqual({ hidden: null, anchor: 100 })
  })

  it('위로 올리면 보이고, 맨 위면 항상 보인다', () => {
    expect(stepFabScroll(200, 150, 1000).hidden).toBe(false)
    expect(stepFabScroll(200, 0, 1000).hidden).toBe(false)
  })

  it('iOS 바운스(음수, 최대 초과)는 범위 안으로 맞춰 깜빡이지 않는다', () => {
    expect(stepFabScroll(null, -30, 1000)).toEqual({ hidden: false, anchor: 0 })
    // 맨 아래에서 끌려 넘어갔다 돌아와도 방향 전환이 아니다
    const atBottom = stepFabScroll(900, 1000, 1000)
    expect(atBottom).toEqual({ hidden: true, anchor: 1000 })
    expect(stepFabScroll(atBottom.anchor, 1040, 1000).hidden).toBeNull()
    expect(stepFabScroll(atBottom.anchor, 1004, 1000).hidden).toBeNull()
  })
})
