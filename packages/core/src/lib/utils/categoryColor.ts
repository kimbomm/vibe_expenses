/** 카테고리 기본 6색. 토큰(chart-1~6)의 CSS 변수와 Tailwind 클래스 이름 */
export const CATEGORY_COLOR_COUNT = 6

export interface CategoryColor {
  /** 1~6 */
  index: number
  /** CSS 변수 참조. 예: style={{ color: color.cssVar }} */
  cssVar: string
  /** 정적 Tailwind 클래스(소스에 문자열로 있어야 CSS에 포함됨) */
  bgClass: string
  textClass: string
  fillClass: string
}

const COLORS: readonly CategoryColor[] = [1, 2, 3, 4, 5, 6].map((n) => ({
  index: n,
  cssVar: `var(--chart-${n})`,
  bgClass: ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6'][
    n - 1
  ],
  textClass: [
    'text-chart-1',
    'text-chart-2',
    'text-chart-3',
    'text-chart-4',
    'text-chart-5',
    'text-chart-6',
  ][n - 1],
  fillClass: [
    'fill-chart-1',
    'fill-chart-2',
    'fill-chart-3',
    'fill-chart-4',
    'fill-chart-5',
    'fill-chart-6',
  ][n - 1],
}))

/** FNV-1a 32비트 해시. 입력이 같으면 항상 같은 값 */
function hash(name: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** 카테고리 이름 → chart-1~6 중 하나(디자인 결정 9). 앞뒤 공백은 무시한다 */
export function getCategoryColor(name: string): CategoryColor {
  return COLORS[hash(name.trim().normalize('NFC')) % CATEGORY_COLOR_COUNT]
}
