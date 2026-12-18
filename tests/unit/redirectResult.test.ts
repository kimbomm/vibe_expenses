import { beforeEach, describe, expect, it, vi } from 'vitest'

const getRedirectResult = vi.fn()
vi.mock('firebase/auth', () => ({
  getRedirectResult: (...args: unknown[]) => getRedirectResult(...args),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  signOut: vi.fn(),
  GoogleAuthProvider: class {
    addScope() {}
    setCustomParameters() {}
  },
}))
vi.mock('@vibe/core/firebase/config', () => ({ auth: {} }))

import { consumeRedirectResult } from '@vibe/core/entities/user/api/authApi'

const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  getRedirectResult.mockReset()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
})

describe('consumeRedirectResult', () => {
  it('리다이렉트를 시작한 적이 없으면 none', async () => {
    expect(await consumeRedirectResult()).toEqual({ status: 'none' })
    expect(getRedirectResult).not.toHaveBeenCalled()
  })

  it('결과가 비면 empty, 사용자가 있으면 success, 오류는 error', async () => {
    store.set('authRedirectPending', '1')
    getRedirectResult.mockResolvedValueOnce(null)
    expect(await consumeRedirectResult()).toEqual({ status: 'empty' })

    store.set('authRedirectPending', '1')
    getRedirectResult.mockResolvedValueOnce({ user: {} })
    expect(await consumeRedirectResult()).toEqual({ status: 'success' })

    store.set('authRedirectPending', '1')
    const boom = new Error('x')
    getRedirectResult.mockRejectedValueOnce(boom)
    expect(await consumeRedirectResult()).toEqual({ status: 'error', error: boom })
  })

  it('표시는 한 번만 쓰인다: 끝난 뒤 다시 부르면 none', async () => {
    store.set('authRedirectPending', '1')
    getRedirectResult.mockResolvedValueOnce(null)
    await consumeRedirectResult()
    expect(await consumeRedirectResult()).toEqual({ status: 'none' })
  })

  it('개발 서버 StrictMode처럼 연달아 두 번 불러도 둘 다 같은 결과를 받는다', async () => {
    store.set('authRedirectPending', '1')
    getRedirectResult.mockResolvedValueOnce(null)
    const [first, second] = await Promise.all([consumeRedirectResult(), consumeRedirectResult()])
    expect(first).toEqual({ status: 'empty' })
    expect(second).toEqual({ status: 'empty' })
    expect(getRedirectResult).toHaveBeenCalledTimes(1)
  })
})
