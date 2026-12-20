import type { Transaction } from './types'

/** 이미 조회한 달을 다시 읽지 않는 시간. 내 저장·수정·삭제는 스토어 캐시에 바로 반영되므로 다른 기기 변경만 이 시간만큼 늦게 보인다 */
export const MONTH_CACHE_TTL_MS = 5 * 60 * 1000

export interface FetchedMonth {
  at: number
  /** 조회 직후 스토어의 lastFetched */
  storeStamp: number | undefined
  /** 조회 결과에 거래가 있었는지. 빈 달은 다른 조회가 캐시를 바꿔도 잃을 것이 없다 */
  hadData: boolean
}

/**
 * 월 조회 기록(키: `${ledgerId}_${YYYY-MM}`). 조회 시각과 그때의 스토어 상태를 둔다.
 * `useMonthTransactions`(홈·내역·통계)가 캐시 판단에 쓰고, 거래 스토어는 캐시에 없는 거래를
 * 수정해 이 달 목록을 로컬로 고칠 수 없을 때 이 기록을 보고 그 달을 다시 읽거나 기록을 지운다.
 * 스토어와 훅이 서로 가져다 쓰지 않도록 별도 모듈에 둔다
 */
export const fetchedMonths = new Map<string, FetchedMonth>()

export function hasMonthData(
  ledgerTransactions: readonly Transaction[],
  year: number,
  month: number
) {
  return ledgerTransactions.some(
    (t) => t.date.getFullYear() === year && t.date.getMonth() === month - 1
  )
}
