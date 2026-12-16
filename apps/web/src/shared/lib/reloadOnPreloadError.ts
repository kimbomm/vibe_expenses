const KEY = 'vibe:preload-reload-at'
const WINDOW_MS = 10_000

/**
 * 배포 뒤 열어 둔 탭은 옛 해시 청크를 요청해 실패한다(호스팅이 index.html을 200으로 돌려줌).
 * Vite가 청크·CSS 로드 실패 때 보내는 `vite:preloadError`에서 새로고침을 한 번만 한다.
 * 10초 안에 이미 새로고침했다면 무한 반복을 막으려고 건너뛰고, 셸 router의 errorElement가 안내를 보여 준다
 */
export function reloadOnPreloadError() {
  window.addEventListener('vite:preloadError', (event) => {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < WINDOW_MS) return
    sessionStorage.setItem(KEY, String(Date.now()))
    event.preventDefault()
    window.location.reload()
  })
}
