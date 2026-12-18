import { parseMonthKey, toMonthKey, type MonthRef } from './dashboardSummary'

/**
 * 홈의 "많이 쓴 곳" → 거래 내역 이동에 쓰는 라우터 state.
 * 카테고리 이름과 월만 담는다(금액·내역 같은 복호화한 값은 넣지 않는다).
 */
export interface TransactionsRouteState {
  /** 지출 대분류 이름 */
  category: string
  /** YYYY-MM */
  month: string
}

export function buildTransactionsRouteState(
  category: string,
  month: MonthRef
): TransactionsRouteState {
  return { category, month: toMonthKey(month) }
}

/** location.state를 믿지 않고 검사한다. 모양이 다르면 null */
export function parseTransactionsRouteState(
  state: unknown
): { category: string; month: MonthRef } | null {
  if (!state || typeof state !== 'object') return null
  const { category, month } = state as Record<string, unknown>
  if (typeof category !== 'string' || !category.trim() || typeof month !== 'string') return null
  const parsed = parseMonthKey(month)
  return parsed ? { category, month: parsed } : null
}
