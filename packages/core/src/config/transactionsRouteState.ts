/**
 * 홈의 "많이 쓴 곳" 등에서 내역 화면으로 넘기는 라우터 state.
 * 금액·내역 같은 복호화된 값은 history에 남지 않도록 월과 카테고리 이름만 담는다.
 */
export interface TransactionsRouteState {
  /** 'YYYY-MM' */
  month?: string
  /** 대분류(category1) 이름 */
  category?: string
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/** location.state는 unknown이므로 받는 쪽에서 모양을 확인하고, 틀린 값은 버린다 */
export function parseTransactionsRouteState(state: unknown): TransactionsRouteState {
  if (!state || typeof state !== 'object') return {}
  const { month, category } = state as Record<string, unknown>
  const result: TransactionsRouteState = {}
  if (typeof month === 'string' && MONTH_PATTERN.test(month)) result.month = month
  if (typeof category === 'string' && category.trim()) result.category = category
  return result
}

/** 'YYYY-MM' → 그 달 1일(로컬). 형식이 틀리면 null */
export function monthKeyToDate(month: string | undefined): Date | null {
  if (!month || !MONTH_PATTERN.test(month)) return null
  const [year, monthNum] = month.split('-').map(Number)
  return new Date(year, monthNum - 1, 1)
}
