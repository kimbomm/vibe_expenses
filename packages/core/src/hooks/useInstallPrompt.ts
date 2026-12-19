import { useCallback, useSyncExternalStore } from 'react'
import { detectIOS, detectStandalone } from '../lib/pwa/detectPlatform'
import {
  getDeferredPrompt,
  setDeferredPrompt,
  subscribeInstallPrompt,
  wasInstalledThisSession,
} from '../lib/pwa/installPrompt'

const getSnapshot = () => getDeferredPrompt()
const getInstalledSnapshot = () => wasInstalledThisSession()

export function useInstallPrompt(): {
  /** 브라우저가 설치 프롬프트를 내줄 수 있는 상태 (이미 설치됐으면 false) */
  canInstall: boolean
  /** 홈 화면 앱으로 열려 있거나 이번 세션에 설치됨 */
  isInstalled: boolean
  /** iOS(Safari): 프롬프트가 없으므로 "공유 > 홈 화면에 추가" 안내 문구용 */
  isIOS: boolean
  /** 설치 프롬프트를 띄우고 결과를 돌려준다. 띄울 수 없으면 'unavailable' */
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
} {
  const deferred = useSyncExternalStore(subscribeInstallPrompt, getSnapshot)
  const installedNow = useSyncExternalStore(subscribeInstallPrompt, getInstalledSnapshot)

  const isInstalled =
    installedNow ||
    detectStandalone((q) => window.matchMedia(q), navigator as { standalone?: boolean })
  const isIOS = detectIOS(navigator)

  const promptInstall = useCallback(async () => {
    const event = getDeferredPrompt()
    if (!event) return 'unavailable' as const
    await event.prompt()
    const { outcome } = await event.userChoice
    // 한 번 쓴 이벤트는 다시 쓸 수 없다
    setDeferredPrompt(null)
    return outcome
  }, [])

  return { canInstall: deferred !== null && !isInstalled, isInstalled, isIOS, promptInstall }
}
