/** chart-1~6 색 칩/막대 클래스. 클래스 이름은 Tailwind가 찾을 수 있게 문자열로 적는다 */
export const CHART_BG = [
  'bg-chart-1',
  'bg-chart-2',
  'bg-chart-3',
  'bg-chart-4',
  'bg-chart-5',
  'bg-chart-6',
] as const

export function chartBg(colorIndex: number): string {
  return CHART_BG[Math.min(Math.max(colorIndex, 1), 6) - 1]
}

export function chartVar(colorIndex: number): string {
  return `var(--chart-${Math.min(Math.max(colorIndex, 1), 6)})`
}
