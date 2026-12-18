import { generateMonthKeys } from '@vibe/core/lib/export/dateUtils'

// 모바일이 core에 같은 규칙을 만들면 그쪽을 쓴다(기간 칩: 최근 3개월 기본 / 최근 12개월 / 직접 선택)

export type SearchPeriod =
  | { kind: 'recent'; months: 3 | 12 }
  | { kind: 'custom'; start: string; end: string }

export const DEFAULT_SEARCH_PERIOD: SearchPeriod = { kind: 'recent', months: 3 }

/** 직접 선택에서 한 번에 조회할 수 있는 최대 개월 수(읽기 폭주를 막는다) */
export const MAX_CUSTOM_MONTHS = 36

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** 이번 달을 포함해 최근 n개월(오래된 달부터) */
export function buildRecentMonthKeys(months: number, now: Date = new Date()): string[] {
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1)
  return generateMonthKeys(
    start.getFullYear(),
    start.getMonth() + 1,
    now.getFullYear(),
    now.getMonth() + 1
  )
}

export type PeriodResolution = { ok: true; monthKeys: string[] } | { ok: false; error: string }

/** 기간 칩 값을 조회할 월 목록으로 바꾼다. 직접 선택이 잘못되면 칸 아래에 보여 줄 문구를 돌려준다 */
export function resolveSearchPeriod(
  period: SearchPeriod,
  now: Date = new Date()
): PeriodResolution {
  if (period.kind === 'recent')
    return { ok: true, monthKeys: buildRecentMonthKeys(period.months, now) }
  if (!MONTH_PATTERN.test(period.start) || !MONTH_PATTERN.test(period.end)) {
    return { ok: false, error: '시작월과 끝월을 골라 주세요' }
  }
  if (period.start > period.end) return { ok: false, error: '시작월이 끝월보다 늦어요' }
  const [sy, sm] = period.start.split('-').map(Number)
  const [ey, em] = period.end.split('-').map(Number)
  const monthKeys = generateMonthKeys(sy, sm, ey, em)
  if (monthKeys.length > MAX_CUSTOM_MONTHS) {
    return { ok: false, error: `한 번에 ${MAX_CUSTOM_MONTHS}개월까지 찾을 수 있어요` }
  }
  return { ok: true, monthKeys }
}

/** 같은 기간을 다시 열 때 캐시를 쓰기 위한 키 */
export function periodCacheKey(ledgerId: string, monthKeys: string[]): string {
  return `${ledgerId}|${monthKeys[0]}~${monthKeys[monthKeys.length - 1]}`
}
