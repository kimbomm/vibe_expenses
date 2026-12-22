import { formatNumber } from './format'

const UNITS = [
  { size: 10_000, label: '만' },
  { size: 100_000_000, label: '억' },
  { size: 1_000_000_000_000, label: '조' },
] as const

/**
 * 짧은 금액(달력 칸, 도넛 중앙, 차트 눈금). 모바일·PC가 같은 규칙을 쓴다.
 *
 * - 1만 미만은 쉼표 정수 그대로(`8,500`). `천` 단위는 쓰지 않는다
 * - 1만 이상은 만·억·조 중 넘는 가장 큰 단위. 단위 안의 값이 100 미만이면 소수 첫째 자리
 *   (`1.2만`, `6만`: `.0` 생략), 100 이상이면 쉼표 정수(`1,235만`)
 * - 반올림한 값이 10,000 이상이면 윗단위로 올려 다시 계산한다(99,999,999 → `1억`)
 * - 부호는 붙이지 않는다(절댓값). 반올림은 정수 연산으로 해 부동소수점 오차를 피한다
 */
export function compactWon(amount: number): string {
  if (!Number.isFinite(amount)) return ''
  const n = Math.round(Math.abs(amount))
  if (n < 10_000) return formatNumber(n)

  let index = 0
  while (index + 1 < UNITS.length && n >= UNITS[index + 1].size) index += 1

  for (; index < UNITS.length; index += 1) {
    const { size, label } = UNITS[index]
    const value = roundValue(n, size)
    const isLast = index === UNITS.length - 1
    if (value >= 10_000 && !isLast) continue
    return `${formatValue(value)}${label}`
  }
  return ''
}

/** n / size를 100 미만이면 소수 1자리, 아니면 정수로 반올림한다 */
function roundValue(n: number, size: number): number {
  if (n < size * 100) return Math.round((n * 10) / size) / 10
  return Math.round(n / size)
}

function formatValue(value: number): string {
  return Number.isInteger(value) ? formatNumber(value) : value.toFixed(1)
}
