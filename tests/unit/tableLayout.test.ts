import { describe, expect, it } from 'vitest'
import {
  COLUMN_WIDTH,
  MIN_STACKED_TITLE_WIDTH,
  MIN_TITLE_WIDTH,
  resolveCompactLayout,
} from '../../packages/desktop/src/widgets/transaction-table/lib/tableLayout'

const base = { showDate: true, showAuthor: false, canEdit: true }

describe('resolveCompactLayout', () => {
  it('폭을 아직 모르면 기본 모양', () => {
    expect(resolveCompactLayout({ ...base, width: null })).toEqual({
      stackCategory: false,
      hideAuthor: false,
    })
  })

  it('1280px 월 전체 패널(478px)은 카테고리를 내역 아래로 내리고 내역 열이 120px 이상 남는다', () => {
    for (const showAuthor of [false, true]) {
      const layout = resolveCompactLayout({ ...base, showAuthor, width: 478 })
      expect(layout.stackCategory).toBe(true)
      const author = showAuthor && !layout.hideAuthor ? COLUMN_WIDTH.author : 0
      const title =
        478 - author - COLUMN_WIDTH.date - COLUMN_WIDTH.amount - COLUMN_WIDTH.actionsCompact
      expect(title).toBeGreaterThanOrEqual(MIN_STACKED_TITLE_WIDTH)
    }
  })

  it('1440px 패널(638px)은 작성자가 없으면 지금 모양, 있으면 내려 쓴다', () => {
    expect(resolveCompactLayout({ ...base, width: 638 }).stackCategory).toBe(false)
    expect(resolveCompactLayout({ ...base, showAuthor: true, width: 638 }).stackCategory).toBe(true)
  })

  it('금액 열은 +99,999,999원이 들어가는 136px 이상', () => {
    expect(COLUMN_WIDTH.amount).toBeGreaterThanOrEqual(136)
  })

  it('내려 써도 내역 열이 모자라면 작성 열을 뺀다', () => {
    const layout = resolveCompactLayout({ ...base, showAuthor: true, width: 400 })
    expect(layout).toEqual({ stackCategory: true, hideAuthor: true })
  })

  it('나누어 둘 수 있는 폭이면 카테고리 열을 유지한다', () => {
    const width =
      COLUMN_WIDTH.date + COLUMN_WIDTH.amount + COLUMN_WIDTH.actionsCompact + COLUMN_WIDTH.category + MIN_TITLE_WIDTH
    expect(resolveCompactLayout({ ...base, width }).stackCategory).toBe(false)
    expect(resolveCompactLayout({ ...base, width: width - 1 }).stackCategory).toBe(true)
  })
})
