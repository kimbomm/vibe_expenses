import preset from '@vibe/config/tailwind'

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    // 이동 중 임시: 루트 src (패키지로 옮기면 해당 경로로 교체)
    '../../src/**/*.{js,ts,jsx,tsx}',
  ],
}
