// 공유 Tailwind 프리셋 (v3). 앱은 presets: [preset] 으로 쓰고 content만 직접 지정한다.
import { borderRadius, colors, fontFamily } from '@vibe/tokens/tailwind-theme'

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  theme: {
    extend: { fontFamily, colors, borderRadius },
  },
  plugins: [],
}
