import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
