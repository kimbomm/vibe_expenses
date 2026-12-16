import { GoogleAuthProvider, signInWithCredential, type Auth } from 'firebase/auth'

// 에뮬레이터 전용 테스트 로그인 헬퍼. config.ts가 에뮬레이터 모드에서만 동적 import 한다.
// 에뮬레이터 Auth는 서명 없는 id token을 받아 주므로, 이름으로 가짜 Google 계정을 만든다
export function installEmulatorLogin(auth: Auth) {
  const login = (name: string) => {
    const id = encodeURIComponent(name)
    const idToken = JSON.stringify({
      sub: `emu-${id}`,
      email: `${id}@example.test`,
      email_verified: true,
      name,
    })
    return signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
  }
  ;(window as unknown as { __login: typeof login }).__login = login
}
