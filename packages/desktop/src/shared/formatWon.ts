import { formatNumber } from '@vibe/core/lib/utils/format'
import { isReadableAmount, UNREADABLE_AMOUNT_LABEL } from '@vibe/core/lib/utils/amount'

/**
 * 금액 표시: 원 단위, 천 단위 쉼표. 부호는 sign으로 붙인다("−"는 마이너스 기호).
 * 복호화하지 못한 금액(NaN)은 0원이 아니라 "금액을 읽을 수 없어요"
 */
export function formatWon(amount: number, sign?: '+' | '−'): string {
  if (!isReadableAmount(amount)) return UNREADABLE_AMOUNT_LABEL
  return `${sign ?? ''}${formatNumber(Math.abs(amount))}원`
}

/** 순수입처럼 값에 따라 부호가 바뀌는 금액. 0원은 부호 없이 */
export function formatSignedWon(amount: number): string {
  if (!isReadableAmount(amount)) return UNREADABLE_AMOUNT_LABEL
  if (amount === 0) return formatWon(0)
  return formatWon(amount, amount > 0 ? '+' : '−')
}
