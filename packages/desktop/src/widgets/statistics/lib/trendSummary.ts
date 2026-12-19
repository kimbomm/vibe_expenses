import { formatWon } from '../../../shared/formatWon'
import type { TrendPoint } from './statistics'

/** 마지막 두 달 지출을 말로 옮긴 한 줄(차트의 텍스트 대체이자 요약) */
export function trendSummary(points: readonly TrendPoint[]): string {
  const current = points[points.length - 1]
  const previous = points[points.length - 2]
  if (!current) return ''
  if (!previous || previous.expenseCount === 0) {
    return `${current.label} 지출은 ${formatWon(current.expense)}이에요`
  }
  const diff = current.expense - previous.expense
  if (diff === 0) return `${current.label} 지출은 ${previous.label}과 같아요`
  return `${current.label} 지출은 ${previous.label}보다 ${formatWon(Math.abs(diff))} ${
    diff > 0 ? '많아요' : '적어요'
  }`
}
