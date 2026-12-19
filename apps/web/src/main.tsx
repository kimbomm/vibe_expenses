import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { shellPromise } from './shell'
import { ShellLoading } from './shared/ui/ShellLoading'
import { reloadOnPreloadError } from './shared/lib/reloadOnPreloadError'
import { captureInstallPrompt } from '@vibe/core/lib/pwa/installPrompt'

reloadOnPreloadError()
// 셸 로드 전에 오는 beforeinstallprompt를 놓치지 않도록 먼저 등록한다
captureInstallPrompt()

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch((error) => console.error('Service worker registration failed', error))
  })
}

// 셸 청크 다운로드는 위 import()로 이미 시작됐다. 렌더는 도착한 뒤에 한다
const Shell = lazy(() => shellPromise)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<ShellLoading />}>
      <Shell />
    </Suspense>
  </StrictMode>
)
