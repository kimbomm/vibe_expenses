/** 검색 기간 칩 3개. 기본은 최근 3개월 */
export type SearchPeriodKind = 'recent3' | 'recent12' | 'custom'

export interface SearchPeriod {
  kind: SearchPeriodKind
  /** custom일 때 'YYYY-MM' (시작월, 종료월 포함) */
  startMonth?: string
  endMonth?: string
}

export const SEARCH_RECENT_MONTHS: Record<'recent3' | 'recent12', number> = {
  recent3: 3,
  recent12: 12,
}

/** 직접 선택으로 한 번에 읽을 수 있는 최대 월 수(읽기 비용 상한) */
export const SEARCH_MAX_CUSTOM_MONTHS = 24

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/

export function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

/** Date → 'YYYY-MM'(로컬) */
export function monthKeyOf(date: Date): string {
  return toMonthKey(date.getFullYear(), date.getMonth() + 1)
}

function parseMonth(value: string | undefined): { year: number; month: number } | null {
  const match = value ? MONTH_PATTERN.exec(value) : null
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null
}

/** 시작월~종료월(포함)의 'YYYY-MM' 목록. 형식이 틀리거나 시작이 종료보다 늦으면 빈 배열 */
export function monthRange(startMonth: string, endMonth: string): string[] {
  const start = parseMonth(startMonth)
  const end = parseMonth(endMonth)
  if (!start || !end) return []
  const keys: string[] = []
  let year = start.year
  let month = start.month
  while (year < end.year || (year === end.year && month <= end.month)) {
    keys.push(toMonthKey(year, month))
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return keys
}

/** 직접 선택 기간이 올바르지 않을 때의 안내 문구. 올바르면 null */
export function validateCustomPeriod(
  startMonth: string | undefined,
  endMonth: string | undefined
): string | null {
  if (!parseMonth(startMonth) || !parseMonth(endMonth)) return '시작과 끝 달을 골라 주세요'
  const keys = monthRange(startMonth!, endMonth!)
  if (keys.length === 0) return '시작 달이 끝 달보다 늦어요'
  if (keys.length > SEARCH_MAX_CUSTOM_MONTHS)
    return `한 번에 ${SEARCH_MAX_CUSTOM_MONTHS}개월까지 찾을 수 있어요`
  return null
}

/** 기간 → 조회할 월 목록(오래된 달부터). 직접 선택이 올바르지 않으면 빈 배열 */
export function resolveSearchMonthKeys(period: SearchPeriod, now: Date = new Date()): string[] {
  if (period.kind === 'custom') {
    if (validateCustomPeriod(period.startMonth, period.endMonth)) return []
    return monthRange(period.startMonth!, period.endMonth!)
  }
  const count = SEARCH_RECENT_MONTHS[period.kind]
  const start = new Date(now.getFullYear(), now.getMonth() - (count - 1), 1)
  return monthRange(
    toMonthKey(start.getFullYear(), start.getMonth() + 1),
    toMonthKey(now.getFullYear(), now.getMonth() + 1)
  )
}
