/** Chrome 계열의 beforeinstallprompt 이벤트 (표준 타입에 없다) */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type Listener = () => void

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<Listener>()
const emit = () => listeners.forEach((l) => l())

export function getDeferredPrompt() {
  return deferred
}
export function wasInstalledThisSession() {
  return installed
}
export function subscribeInstallPrompt(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setDeferredPrompt(event: BeforeInstallPromptEvent | null) {
  deferred = event
  emit()
}

/**
 * 셸이 lazy 로드되기 전에 이벤트가 올 수 있어 apps/web 엔트리에서 이른 시점에 한 번 호출한다.
 * 이 모듈은 React·Firebase를 가져오지 않아 엔트리 크기를 거의 늘리지 않는다.
 */
export function captureInstallPrompt(target: Window = window): void {
  target.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    setDeferredPrompt(e as BeforeInstallPromptEvent)
  })
  target.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
}

/** 홈 화면 앱(standalone)으로 열렸는지 */
export function detectStandalone(
  matchMedia: (q: string) => { matches: boolean },
  nav: { standalone?: boolean }
): boolean {
  return matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

/** iPhone·iPad (iPadOS 13+는 Mac으로 위장하므로 터치 지점 수로 구분) */
export function detectIOS(nav: {
  userAgent: string
  platform?: string
  maxTouchPoints?: number
}): boolean {
  if (/iPad|iPhone|iPod/.test(nav.userAgent)) return true
  return nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1
}
