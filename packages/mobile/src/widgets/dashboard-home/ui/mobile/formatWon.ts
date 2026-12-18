import { formatNumber } from '@vibe/core/lib/utils'

/** 1,284,500원 */
export function formatWon(value: number): string {
  return `${formatNumber(Math.abs(value))}원`
}

/** 부호를 붙인다. 지출·마이너스는 가운데 점이 아닌 마이너스 기호(−) */
export function formatSignedWon(value: number): string {
  if (value === 0) return formatWon(0)
  return `${value > 0 ? '+' : '−'}${formatWon(value)}`
}
