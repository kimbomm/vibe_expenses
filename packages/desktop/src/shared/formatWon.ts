import { formatNumber } from '@vibe/core/lib/utils'

/** 금액 표시: 원 단위, 천 단위 쉼표. 부호는 sign으로 붙인다("−"는 마이너스 기호) */
export function formatWon(amount: number, sign?: '+' | '−'): string {
  return `${sign ?? ''}${formatNumber(Math.abs(amount))}원`
}

/** 순수입처럼 값에 따라 부호가 바뀌는 금액. 0원은 부호 없이 */
export function formatSignedWon(amount: number): string {
  if (amount === 0) return formatWon(0)
  return formatWon(amount, amount > 0 ? '+' : '−')
}
