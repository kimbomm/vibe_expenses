import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // .env는 저장소 루트에 둔다 (import.meta.env.VITE_FIREBASE_*)
  envDir: path.resolve(__dirname, '../..'),
  resolve: {
    alias: {
      // 이동 중 임시 별칭: 아직 옮기지 않은 루트 src. 6단계에서 제거
      '@': path.resolve(__dirname, '../../src'),
    },
  },
  server: {
    headers: {
      // COOP 오류 완화를 위한 헤더 설정 (팝업 방식 사용 시)
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
  },
})
