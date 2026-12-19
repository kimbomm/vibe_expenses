// 엔트리(main.tsx)가 쓰는 installPrompt.ts와 파일을 나눠, 판별 함수는 설정 화면 청크에만 들어가게 한다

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
