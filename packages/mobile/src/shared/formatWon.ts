import { formatNumber, isReadableAmount, UNREADABLE_AMOUNT_LABEL } from '@vibe/core/lib/utils'

/** 1,284,500원. 복호화하지 못한 금액(NaN)은 0원이 아니라 "금액을 읽을 수 없어요" */
export function formatWon(value: number): string {
  if (!isReadableAmount(value)) return UNREADABLE_AMOUNT_LABEL
  return `${formatNumber(Math.abs(value))}원`
}

/** 부호를 붙인다. 지출·마이너스는 가운데 점이 아닌 마이너스 기호(−) */
export function formatSignedWon(value: number): string {
  if (!isReadableAmount(value)) return UNREADABLE_AMOUNT_LABEL
  if (value === 0) return formatWon(0)
  return `${value > 0 ? '+' : '−'}${formatWon(value)}`
}
