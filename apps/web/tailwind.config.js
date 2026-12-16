import preset from '@vibe/config/tailwind'

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    // 워크스페이스 패키지 소스: 누락되면 그 안의 클래스가 CSS에서 빠진다
    '../../packages/{core,ui-desktop,ui-mobile,desktop,mobile}/src/**/*.{js,ts,jsx,tsx}',
    // 이동 중 임시: 루트 src (패키지로 옮기면 해당 경로로 교체)
    '../../src/**/*.{js,ts,jsx,tsx}',
  ],
}
