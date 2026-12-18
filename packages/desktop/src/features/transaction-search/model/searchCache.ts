import type { Transaction } from '@vibe/core/types'

/** 같은 기간을 다시 열 때 쓰는 조회 결과(복호화된 값이므로 메모리에만 둔다) */
export const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000

const cache = new Map<string, { at: number; transactions: Transaction[] }>()

export function readSearchCache(key: string): Transaction[] | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() - entry.at >= SEARCH_CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return entry.transactions
}

export function writeSearchCache(key: string, transactions: Transaction[]) {
  cache.set(key, { at: Date.now(), transactions })
}

/** 거래를 추가·수정·삭제·가져오기 한 뒤 부른다. 다음 검색은 서버에서 다시 읽는다 */
export function invalidateSearchCache() {
  cache.clear()
}
