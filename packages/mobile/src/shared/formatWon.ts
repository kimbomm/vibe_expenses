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

/** 달력 칸용 짧은 금액: 8.5천, 1.2만, 32만, 1.5억 */
export function formatCompactWon(value: number): string {
  const n = Math.abs(value)
  const trim = (v: number) => String(Math.round(v * 10) / 10)
  if (n >= 100_000_000) return `${trim(n / 100_000_000)}억`
  if (n >= 9_950) {
    const man = n / 10_000
    return man >= 10 ? `${Math.round(man)}만` : `${trim(man)}만`
  }
  if (n >= 1_000) return `${trim(n / 1_000)}천`
  return String(n)
}
