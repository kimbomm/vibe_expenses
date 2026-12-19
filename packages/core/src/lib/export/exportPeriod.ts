/**
 * 거래 내보내기 기간 계산 (순수 로직)
 *
 * 월은 'YYYY-MM' 문자열로 다룬다. 사전 조회 없이 선택한 기간의 월만 계산한다
 */

export type ExportPeriodKind = 'thisMonth' | 'thisYear' | 'all' | 'custom'

export interface ExportPeriod {
  kind: ExportPeriodKind
  /** custom일 때 시작·끝 월 'YYYY-MM' */
  startKey?: string
  endKey?: string
}

export type ExportRangeError = 'range-incomplete' | 'range-reversed' | 'range-future'

export const EXPORT_RANGE_MESSAGES: Record<ExportRangeError, string> = {
  'range-incomplete': '시작월과 끝월을 골라 주세요',
  'range-reversed': '시작월이 끝월보다 늦어요',
  'range-future': '시작월이 이번 달보다 늦어요',
}

export type ExportRangeResult =
  | { ok: true; startKey: string; endKey: string; monthKeys: string[] }
  | { ok: false; error: ExportRangeError }

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/

export function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function monthKeyOf(date: Date): string {
  return toMonthKey(date.getFullYear(), date.getMonth() + 1)
}

export function isMonthKey(value: string | undefined): value is string {
  return !!value && MONTH_KEY.test(value)
}

/** start~end(포함)의 월 목록. start > end면 빈 배열 */
export function listMonthKeys(startKey: string, endKey: string): string[] {
  if (!isMonthKey(startKey) || !isMonthKey(endKey) || startKey > endKey) return []
  const keys: string[] = []
  let [year, month] = startKey.split('-').map(Number)
  const [endYear, endMonth] = endKey.split('-').map(Number)
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(toMonthKey(year, month))
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return keys
}

/**
 * "전체"의 시작 월. 추가 읽기 없이 이미 메모리에 있는 값으로 정한다:
 * 가계부 생성 월과, 캐시에 읽어 둔 거래 중 가장 이른 월 가운데 이른 쪽.
 * (생성일보다 과거 날짜로 가져온 거래를 놓치지 않으려고 캐시를 함께 본다)
 * 둘 다 없으면 이번 달
 */
export function resolveAllStartKey(
  ledgerCreatedAt: Date | undefined,
  cachedEarliest: Date | undefined,
  now: Date
): string {
  const candidates = [ledgerCreatedAt, cachedEarliest]
    .filter((d): d is Date => d instanceof Date && !isNaN(d.getTime()))
    .map(monthKeyOf)
  if (candidates.length === 0) return monthKeyOf(now)
  const earliest = candidates.sort()[0]
  // 미래 월에서 시작하는 일은 없게 한다
  const currentKey = monthKeyOf(now)
  return earliest > currentKey ? currentKey : earliest
}

/** 선택한 기간을 월 목록으로 바꾼다. 끝 월은 이번 달을 넘지 않는다(미래 월은 읽지 않는다) */
export function resolveExportRange(
  period: ExportPeriod,
  context: { now: Date; allStartKey: string }
): ExportRangeResult {
  const currentKey = monthKeyOf(context.now)
  let startKey: string
  let endKey: string

  switch (period.kind) {
    case 'thisMonth':
      startKey = currentKey
      endKey = currentKey
      break
    case 'thisYear':
      startKey = toMonthKey(context.now.getFullYear(), 1)
      endKey = currentKey
      break
    case 'all':
      startKey = context.allStartKey
      endKey = currentKey
      break
    case 'custom': {
      if (!isMonthKey(period.startKey) || !isMonthKey(period.endKey)) {
        return { ok: false, error: 'range-incomplete' }
      }
      if (period.startKey > period.endKey) return { ok: false, error: 'range-reversed' }
      if (period.startKey > currentKey) return { ok: false, error: 'range-future' }
      startKey = period.startKey
      endKey = period.endKey > currentKey ? currentKey : period.endKey
      break
    }
  }

  return { ok: true, startKey, endKey, monthKeys: listMonthKeys(startKey, endKey) }
}

/** 파일 이름에 날짜를 넣는다. 한 달: 거래내역_2026-12 / 범위: 거래내역_2026-01_2026-12 / 전체: 거래내역_전체_2026-12-19 */
export function buildExportFilename(
  kind: ExportPeriodKind,
  startKey: string,
  endKey: string,
  now: Date
): string {
  if (kind === 'all') {
    const day = String(now.getDate()).padStart(2, '0')
    return `거래내역_전체_${monthKeyOf(now)}-${day}.xlsx`
  }
  const part = startKey === endKey ? startKey : `${startKey}_${endKey}`
  return `거래내역_${part}.xlsx`
}

/**
 * 월별 조회 결과를 모아 두는 쪽이 다시 시도할 때 건너뛸 월을 계산한다.
 * 이미 가져온 월은 유지하고 아직 못 가져온 월만 순서대로 돌려준다
 */
export function remainingMonthKeys(monthKeys: string[], loaded: ReadonlySet<string>): string[] {
  return monthKeys.filter((key) => !loaded.has(key))
}
