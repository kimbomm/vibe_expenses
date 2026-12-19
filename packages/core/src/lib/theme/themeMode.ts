export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

/** apps/web/index.html의 인라인 스크립트와 같은 키를 쓴다 (바꾸면 둘 다 고친다) */
export const THEME_STORAGE_KEY = 'hanjigap-theme-mode'
export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** 저장된 모드. 없거나 깨졌거나 저장소 접근이 막히면(사생활 보호 모드) 'system' */
export function readThemeMode(storage: StorageLike | undefined): ThemeMode {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY)
    return isThemeMode(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

/** 'system'은 키를 지워 기본값으로 돌린다 */
export function writeThemeMode(storage: StorageLike | undefined, mode: ThemeMode): void {
  try {
    if (mode === 'system') storage?.removeItem(THEME_STORAGE_KEY)
    else storage?.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // 저장 실패해도 이번 세션 화면에는 적용된다
  }
}

export function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode
}

/** `<html>`에 .dark 클래스를 맞추고 color-scheme도 같이 둔다 (폼 컨트롤·스크롤바) */
export function applyTheme(
  root: Pick<HTMLElement, 'classList' | 'style'>,
  resolved: ResolvedTheme
): void {
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
}
