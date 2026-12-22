/** 열 폭(px). 표의 `<col>` 클래스와 같은 값이다 */
export const COLUMN_WIDTH = {
  author: 40,
  date: 64,
  category: 176,
  /** `+99,999,999원`(14px, tabular-nums 약 104px)이 좌우 여백 24px와 함께 잘리지 않는 폭 */
  amount: 136,
  actionsFull: 116,
  actionsCompact: 88,
  actionsNone: 16,
} as const

/** 내역 열이 이 폭 아래로 내려가면 읽을 수 없다 */
export const MIN_TITLE_WIDTH = 160
/** 카테고리를 내역 아래 둘째 줄로 내린 뒤에도 내역 열이 이보다 좁으면 작성 아바타 열을 뺀다 */
export const MIN_STACKED_TITLE_WIDTH = 120

export interface TableLayoutInput {
  /** 표가 쓸 수 있는 폭(px). 아직 모르면 null */
  width: number | null
  showDate: boolean
  showAuthor: boolean
  canEdit: boolean
}

export interface TableLayout {
  /** true면 카테고리 열을 없애고 내역 아래 둘째 줄에 쓴다 */
  stackCategory: boolean
  /** true면 작성 아바타 열을 뺀다 */
  hideAuthor: boolean
}

/**
 * compact 표(달력과 나란히 둔 패널)의 열 구성. 카테고리를 별도 열로 두었을 때 내역 열이
 * MIN_TITLE_WIDTH 미만이면 카테고리를 내역 아래로 내리고, 그래도 MIN_STACKED_TITLE_WIDTH 미만이면 작성 열을 뺀다.
 */
export function resolveCompactLayout({
  width,
  showDate,
  showAuthor,
  canEdit,
}: TableLayoutInput): TableLayout {
  if (width === null) return { stackCategory: false, hideAuthor: false }
  const actions = canEdit ? COLUMN_WIDTH.actionsCompact : COLUMN_WIDTH.actionsNone
  const base = (showDate ? COLUMN_WIDTH.date : 0) + COLUMN_WIDTH.amount + actions
  const author = showAuthor ? COLUMN_WIDTH.author : 0
  const separate = width - base - author - COLUMN_WIDTH.category
  if (separate >= MIN_TITLE_WIDTH) return { stackCategory: false, hideAuthor: false }
  const stacked = width - base - author
  return { stackCategory: true, hideAuthor: showAuthor && stacked < MIN_STACKED_TITLE_WIDTH }
}
