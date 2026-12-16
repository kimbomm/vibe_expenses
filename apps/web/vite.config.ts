import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'
import type { Plugin } from 'vite'

// 배포마다 서비스 워커 캐시 이름을 바꾼다. dist/sw.js의 __BUILD_ID__를 빌드 시각으로 치환(옛 캐시는 activate에서 삭제)
function swBuildId(): Plugin {
  let outDir = ''
  return {
    name: 'sw-build-id',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const file = path.join(outDir, 'sw.js')
      if (!fs.existsSync(file)) return
      fs.writeFileSync(
        file,
        fs.readFileSync(file, 'utf8').replace(/__BUILD_ID__/g, Date.now().toString(36))
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), swBuildId()],
  // .env는 저장소 루트에 둔다 (import.meta.env.VITE_FIREBASE_*)
  envDir: path.resolve(__dirname, '../..'),
  build: {
    // scripts/dev/check-shells.mjs가 셸별 청크 의존을 검사하는 데 쓴다
    manifest: true,
  },
  server: {
    headers: {
      // COOP 오류 완화를 위한 헤더 설정 (팝업 방식 사용 시)
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
  },
})
