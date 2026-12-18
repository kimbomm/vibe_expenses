/** 달력 칸에 쓰는 짧은 금액: 8,500 → "8.5천", 12,000 → "1.2만", 3,200,000 → "320만", 100,000,000 → "1억" */
export function compactWon(amount: number): string {
  const value = Math.abs(amount)
  const trim = (n: number) => String(Math.round(n * 10) / 10).replace(/\.0$/, '')
  if (value >= 100_000_000) return `${trim(value / 100_000_000)}억`
  if (value >= 100_000) return `${Math.round(value / 10_000).toLocaleString('ko-KR')}만`
  if (value >= 10_000) return `${trim(value / 10_000)}만`
  if (value >= 1_000) return `${trim(value / 1_000)}천`
  return String(value)
}
