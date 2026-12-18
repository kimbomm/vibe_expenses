import { useCallback, useEffect, useState } from 'react'
import { useAuthStore } from '../entities/user/model/store'
import { consumeRedirectResult, isInAppBrowser } from '../entities/user/api/authApi'
import { usePostLoginTarget } from './usePostLoginTarget'

/** 사용자가 직접 창을 닫은 경우. 오류로 보여 주지 않는다 */
const CANCEL_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

export interface LoginError {
  title: string
  description: string
}

/**
 * 로그인 화면 공통 로직(두 셸이 함께 쓴다): 로그인 시작, 진행·오류 상태, 인앱 브라우저 안내,
 * 리다이렉트 로그인에서 돌아온 결과 확인, 로그인 뒤 이동할 곳.
 */
export function useLogin() {
  const user = useAuthStore((s) => s.user)
  const authLoading = useAuthStore((s) => s.loading)
  const signIn = useAuthStore((s) => s.signIn)
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<LoginError | null>(null)
  const inApp = isInAppBrowser()
  const target = usePostLoginTarget()

  const fail = useCallback(
    (e: unknown) => {
      const code = (e as { code?: string } | null)?.code
      if (code && CANCEL_CODES.includes(code)) return
      setError({
        title: '로그인하지 못했어요',
        description: inApp
          ? '앱 안에서는 Google 로그인이 막혀요. 기본 브라우저(Safari·Chrome)로 열어 주세요.'
          : '팝업이 막혔는지 확인하고 다시 시도해 주세요.',
      })
    },
    [inApp]
  )

  // 리다이렉트 로그인에서 돌아온 경우 실패 결과를 안내한다
  const [redirectEmpty, setRedirectEmpty] = useState(false)
  useEffect(() => {
    let cancelled = false
    void consumeRedirectResult().then((outcome) => {
      if (cancelled) return
      if (outcome.status === 'error') fail(outcome.error)
      if (outcome.status === 'empty') setRedirectEmpty(true)
    })
    return () => {
      cancelled = true
    }
  }, [fail])

  // 결과가 비었는데 인증 확인이 끝나도 사용자가 없으면 조용한 실패다(오류 없이 로그인 화면으로 돌아온 경우)
  useEffect(() => {
    if (redirectEmpty && !authLoading && !user) {
      setRedirectEmpty(false)
      setError({
        title: '로그인을 마치지 못했어요',
        description: inApp
          ? '앱 안에서는 Google 로그인이 막혀요. 기본 브라우저(Safari·Chrome)로 열어 주세요.'
          : '다시 시도해 주세요. 계속 안 되면 Safari·Chrome 같은 브라우저에서 열어 보세요.',
      })
    }
  }, [redirectEmpty, authLoading, user, inApp])

  const login = useCallback(async () => {
    setSigningIn(true)
    setError(null)
    try {
      await signIn()
    } catch (e) {
      fail(e)
    } finally {
      setSigningIn(false)
    }
  }, [signIn, fail])

  return {
    login,
    signingIn,
    error,
    inApp,
    /** 이미 로그인됐거나 인증 상태를 확인하는 중. 이때는 로그인 화면 대신 스플래시를 보인다 */
    checking: !signingIn && (authLoading || !!user),
    /** 로그인 뒤 이동할 곳. 정해지면 replace로 이동한다 */
    target,
  }
}
