import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { resolveAuthDomain } from './authDomain'

// 에뮬레이터 모드: 개발 서버(DEV)이면서 VITE_USE_EMULATOR=true 일 때만 켜진다.
// 운영 빌드는 DEV가 false라 아래 분기와 연결 코드가 번들에서 제거된다 (pnpm check:bundle로 검사)
const useEmulator = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATOR === 'true'

// Firebase 설정
// 에뮬레이터 모드에서는 운영 .env 값을 읽지 않고 demo- 프로젝트와 더미 값만 쓴다
const firebaseConfig = useEmulator
  ? {
      apiKey: 'demo-api-key',
      authDomain: 'demo-vibe.firebaseapp.com',
      projectId: 'demo-vibe',
      storageBucket: 'demo-vibe.appspot.com',
      messagingSenderId: '000000000000',
      appId: '1:000000000000:web:0000000000000000',
    }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
      // 접속한 호스트가 허용 목록(<projectId>.web.app 등)에 있으면 그 호스트를 쓴다(리다이렉트 로그인용)
      authDomain: resolveAuthDomain({
        hostname: typeof location === 'undefined' ? undefined : location.hostname,
        envAuthDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'kookbomm-expenses',
        extraDomains: import.meta.env.VITE_AUTH_EXTRA_DOMAINS,
      }),
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'kookbomm-expenses',
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
    }

// Firebase 설정 확인 (개발 서버에서만)
if (import.meta.env.DEV) {
  console.log('Firebase Config:', {
    apiKey: firebaseConfig.apiKey ? `${firebaseConfig.apiKey.substring(0, 10)}...` : 'MISSING',
    authDomain: firebaseConfig.authDomain || 'MISSING',
    projectId: firebaseConfig.projectId || 'MISSING',
    storageBucket: firebaseConfig.storageBucket || 'MISSING',
    messagingSenderId: firebaseConfig.messagingSenderId || 'MISSING',
    appId: firebaseConfig.appId ? `${firebaseConfig.appId.substring(0, 10)}...` : 'MISSING',
    emulator: useEmulator,
  })
}

// Firebase 초기화
const app = initializeApp(firebaseConfig)

// Auth 및 Firestore 인스턴스
export const auth = getAuth(app)

// SPA에서 리다이렉트 URL 명시적 설정
// Firebase는 기본적으로 현재 URL로 리다이렉트하지만, React Router와의 호환성을 위해 명시적으로 설정
auth.settings.appVerificationDisabledForTesting = false

export const db = getFirestore(app)

// 에뮬레이터 연결: Auth와 Firestore를 함께 연결하고, 하나라도 실패하면 앱 초기화를 멈춘다
if (useEmulator) {
  if (firebaseConfig.projectId !== 'demo-vibe') {
    throw new Error('[emulator] projectId가 demo-vibe가 아니어서 앱 초기화를 중단합니다')
  }
  // 포트가 겹칠 때만 .env.emulator.local 등으로 바꾼다 (기본값은 firebase.json과 같음)
  const authPort = Number(import.meta.env.VITE_EMULATOR_AUTH_PORT || 9099)
  const firestorePort = Number(import.meta.env.VITE_EMULATOR_FIRESTORE_PORT || 8089)
  try {
    connectAuthEmulator(auth, `http://127.0.0.1:${authPort}`, { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', firestorePort)
  } catch (error) {
    throw new Error(`[emulator] 에뮬레이터 연결 실패, 앱 초기화를 중단합니다: ${String(error)}`)
  }
  // 테스트 로그인 헬퍼(window.__login)는 에뮬레이터 모드에서만 동적 import로 붙인다
  void import('./emulatorLogin').then((m) => m.installEmulatorLogin(auth))
}

export default app
