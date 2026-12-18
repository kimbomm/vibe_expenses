import { useSyncExternalStore } from 'react'

/** 창 크기에 따라 배치만 바꾸는 데 쓴다(PC 셸 안에서의 반응형. 셸 자체는 접속 때 한 번 정해진다) */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', callback)
      return () => mql.removeEventListener('change', callback)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
}

/** 1024px 이상: 달력과 표를 나란히 둘 수 있는 폭 */
export const WIDE_QUERY = '(min-width: 1024px)'
