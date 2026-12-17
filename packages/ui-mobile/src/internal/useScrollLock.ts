import { useEffect } from 'react'

let locks = 0
let previousOverflow = ''

/** 시트가 열린 동안 뒤 화면 스크롤을 막는다. 시트가 겹쳐도 마지막 시트가 닫힐 때만 풀린다 */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    if (locks === 0) {
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    locks += 1
    return () => {
      locks -= 1
      if (locks === 0) document.body.style.overflow = previousOverflow
    }
  }, [active])
}
