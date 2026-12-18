// __BUILD_ID__는 빌드 때 vite.config.ts의 swBuildId 플러그인이 배포마다 다른 값으로 바꾼다(개발 서버에서는 그대로)
const CACHE_NAME = 'vibe-runtime-__BUILD_ID__'
const OFFLINE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-maskable-512.png',
]

// 캐시해도 되는 응답인가. 호스팅 리라이트가 옛 청크 URL에 index.html(text/html)을 200으로 돌려주는 경우와,
// /assets/ 아래인데 JS·CSS가 아닌 응답을 캐시하면 깨진 청크가 남아 계속 오류가 난다
function isCacheable(request, response) {
  if (!response || response.status !== 200 || response.type !== 'basic') return false
  const type = response.headers.get('content-type') || ''
  if (type.includes('text/html')) return false
  if (new URL(request.url).pathname.startsWith('/assets/')) {
    return type.includes('javascript') || type.includes('text/css')
  }
  return true
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(OFFLINE_ASSETS))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request

  // Firebase Auth 같은 도메인 로그인 경로(/__/auth/handler, /__/auth/iframe 등)는 건드리지 않는다.
  // OAuth code·state가 붙은 URL이 Cache Storage에 남지 않도록 브라우저 기본 처리로 넘긴다
  if (new URL(request.url).pathname.startsWith('/__/')) {
    return
  }

  if (request.method !== 'GET') {
    return
  }

  // App shell navigation fallback
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(async () => (await caches.match('/index.html')) || Response.error())
    )
    return
  }

  // Network first with cache fallback for static/assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (isCacheable(request, response)) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached)

      return cached || networkFetch
    })
  )
})
