import { useCallback, useSyncExternalStore } from 'react'
import {
  DARK_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  applyTheme,
  readThemeMode,
  resolveTheme,
  writeThemeMode,
  type ResolvedTheme,
  type ThemeMode,
} from '../lib/theme/themeMode'

/**
 * 화면 모드. 첫 적용과 system 추종은 apps/web/index.html의 인라인 스크립트가 맡고,
 * 이 훅은 설정 화면에서 읽고 바꾸는 용도다.
 */
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function subscribe(listener: () => void) {
  listeners.add(listener)
  const mql = window.matchMedia(DARK_MEDIA_QUERY)
  mql.addEventListener('change', listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    mql.removeEventListener('change', listener)
    window.removeEventListener('storage', onStorage)
  }
}

const getMode = (): ThemeMode => readThemeMode(window.localStorage)
const getSystemDark = () => window.matchMedia(DARK_MEDIA_QUERY).matches

export function useThemeMode(): {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
  resolved: ResolvedTheme
} {
  const mode = useSyncExternalStore(subscribe, getMode)
  const systemDark = useSyncExternalStore(subscribe, getSystemDark)

  const setMode = useCallback((next: ThemeMode) => {
    writeThemeMode(window.localStorage, next)
    applyTheme(document.documentElement, resolveTheme(next, getSystemDark()))
    emit()
  }, [])

  return { mode, setMode, resolved: resolveTheme(mode, systemDark) }
}
