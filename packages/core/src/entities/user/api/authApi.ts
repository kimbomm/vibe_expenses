import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
  signOut,
} from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from '../../../firebase/config'

const googleProvider = new GoogleAuthProvider()
// 추가 설정 (선택사항)
googleProvider.addScope('profile')
googleProvider.addScope('email')
// 계정 선택 프롬프트 표시
googleProvider.setCustomParameters({
  prompt: 'select_account',
})

/** 리다이렉트 로그인을 시작했다는 표시. 돌아온 뒤 결과(오류)를 한 번만 확인하려고 쓴다 */
const REDIRECT_PENDING_KEY = 'authRedirectPending'

/** 홈 화면에 설치한 앱(standalone)으로 열렸는지. iOS Safari는 navigator.standalone을 쓴다 */
export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/**
 * 카카오톡·네이버·인스타그램 등 앱 안 브라우저(WebView). Google은 이 환경의 OAuth를
 * (팝업이든 리다이렉트든) 막으므로(disallowed_useragent) 기본 브라우저로 열도록 안내해야 한다
 */
export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  return /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|; wv\)/i.test(
    navigator.userAgent
  )
}

/** 팝업이 동작하지 않는 환경이라는 뜻의 Firebase 오류 */
function isPopupUnavailable(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return (
    code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment'
  )
}

async function startRedirect(): Promise<never> {
  sessionStorage.setItem(REDIRECT_PENDING_KEY, '1')
  // 페이지가 이동하므로 이 Promise는 돌아오지 않는다
  return signInWithRedirect(auth, googleProvider)
}

/**
 * Google 로그인. 기본은 팝업이고, 팝업이 안 되는 환경에서는 리다이렉트로 바꾼다.
 * - standalone(홈 화면 앱): 팝업이 별도 창으로 열리지 않거나 앱 밖으로 나가 돌아오지 못하는 경우가 있어 처음부터 리다이렉트
 * - 팝업이 막히거나(auth/popup-blocked) 환경이 지원하지 않으면(operation-not-supported) 리다이렉트로 재시도
 * 리다이렉트로 시작하면 페이지가 이동하므로 이 함수는 끝나지 않는다. 결과는 돌아온 뒤
 * onAuthStateChanged가 알려 주고, 실패는 consumeRedirectResult()로 확인한다
 */
export async function signInWithGoogle(): Promise<User> {
  if (isStandaloneDisplay()) return startRedirect()
  try {
    const result = await signInWithPopup(auth, googleProvider)
    return result.user
  } catch (error) {
    if (isPopupUnavailable(error)) return startRedirect()
    console.error('Google 로그인 실패:', (error as { code?: string } | null)?.code ?? error)
    throw error
  }
}

/**
 * 리다이렉트 로그인에서 돌아온 결과를 한 번 확인한다. 로그인 화면이 마운트될 때 호출한다.
 * - 'none': 리다이렉트를 시작한 적이 없다
 * - 'success': 로그인됐다
 * - 'empty': 시작했는데 결과가 없다(저장소 파티셔닝 등으로 조용히 실패한 경우)
 * - 'error': 오류가 났다(error에 담김)
 */
export type RedirectOutcome =
  | { status: 'none' | 'success' | 'empty' }
  | { status: 'error'; error: unknown }

async function readRedirectResult(): Promise<RedirectOutcome> {
  if (sessionStorage.getItem(REDIRECT_PENDING_KEY) !== '1') return { status: 'none' }
  sessionStorage.removeItem(REDIRECT_PENDING_KEY)
  try {
    const result = await getRedirectResult(auth)
    return { status: result ? 'success' : 'empty' }
  } catch (error) {
    return { status: 'error', error }
  }
}

/** 진행 중인 확인. 개발 서버의 StrictMode는 효과를 두 번 실행하는데, 첫 호출이 표시를 지우므로 둘째 호출이 결과를 잃지 않게 같은 확인을 나눠 쓴다 */
let inFlightRedirectResult: Promise<RedirectOutcome> | null = null

export function consumeRedirectResult(): Promise<RedirectOutcome> {
  if (!inFlightRedirectResult) {
    // 확인이 끝나면 비운다. 이후 마운트(다시 로그인 화면)는 표시가 이미 없으므로 'none'을 받는다
    inFlightRedirectResult = readRedirectResult().finally(() => {
      inFlightRedirectResult = null
    })
  }
  return inFlightRedirectResult
}

// 로그아웃
export async function signOutUser(): Promise<void> {
  try {
    await signOut(auth)
  } catch (error) {
    console.error('로그아웃 실패:', error)
    throw error
  }
}
