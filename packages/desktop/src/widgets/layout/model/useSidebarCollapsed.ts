import { useCallback, useState, useSyncExternalStore } from 'react'

// UI 상태(접힘 여부)만 저장한다. 사용자 데이터는 넣지 않는다
const STORAGE_KEY = 'vibe.sidebar.collapsed'
// 태블릿(768~1023px)에서는 본문을 넓게 쓰도록 사이드바를 자동으로 접는다
const NARROW_QUERY = '(max-width: 1023px)'

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function subscribeNarrow(callback: () => void) {
  const mql = window.matchMedia(NARROW_QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

/** 사이드바 접힘. 사용자가 고른 값은 새로고침 뒤에도 유지하고, 좁은 화면에서는 항상 접는다 */
export function useSidebarCollapsed() {
  const [userCollapsed, setUserCollapsed] = useState(readStored)
  const narrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false
  )

  const toggle = useCallback(() => {
    setUserCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
      } catch {
        // 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 이번 접속에서만 유지한다
      }
      return next
    })
  }, [])

  return { collapsed: narrow || userCollapsed, narrow, toggle }
}
