import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  readThemeMode,
  resolveTheme,
  writeThemeMode,
} from '@vibe/core/lib/theme/themeMode'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  }
}

describe('화면 모드 저장·복원', () => {
  it('저장된 값이 없거나 깨졌으면 system', () => {
    expect(readThemeMode(memoryStorage())).toBe('system')
    expect(readThemeMode(memoryStorage({ [THEME_STORAGE_KEY]: 'blue' }))).toBe('system')
    expect(readThemeMode(undefined)).toBe('system')
  })

  it('light·dark는 저장하고 복원한다', () => {
    const s = memoryStorage()
    writeThemeMode(s, 'dark')
    expect(readThemeMode(s)).toBe('dark')
    writeThemeMode(s, 'light')
    expect(readThemeMode(s)).toBe('light')
  })

  it('system으로 돌리면 키를 지운다', () => {
    const s = memoryStorage()
    writeThemeMode(s, 'dark')
    writeThemeMode(s, 'system')
    expect(s.data.has(THEME_STORAGE_KEY)).toBe(false)
  })

  it('저장소가 예외를 던져도 죽지 않는다', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    }
    expect(readThemeMode(broken)).toBe('system')
    expect(() => writeThemeMode(broken, 'dark')).not.toThrow()
  })
})

describe('화면 모드 해석·적용', () => {
  it('system이면 OS 설정을 따르고 수동 지정은 OS와 무관하다', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('html에 .dark와 color-scheme을 맞춘다', () => {
    const classes = new Set<string>()
    const root = {
      classList: {
        toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)),
      },
      style: { colorScheme: '' },
    } as unknown as Parameters<typeof applyTheme>[0]
    applyTheme(root, 'dark')
    expect(classes.has('dark')).toBe(true)
    expect(root.style.colorScheme).toBe('dark')
    applyTheme(root, 'light')
    expect(classes.has('dark')).toBe(false)
  })

  it('index.html 인라인 스크립트가 같은 저장 키를 쓴다', () => {
    const html = readFileSync('apps/web/index.html', 'utf8')
    expect(html).toContain(`'${THEME_STORAGE_KEY}'`)
  })
})
