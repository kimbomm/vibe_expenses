// 운영 빌드 산출물에 개발용 에뮬레이터 연결 코드가 섞이지 않았는지 검사한다.
// 사용: node scripts/dev/check-bundle.mjs [dist 경로]  (기본 apps/web/dist)
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dist = resolve(process.argv[2] ?? 'apps/web/dist')
if (!existsSync(dist)) {
  console.error(`[check-bundle] 산출물 폴더가 없습니다: ${dist} (먼저 빌드하세요)`)
  process.exit(2)
}

const FORBIDDEN = [
  'connectFirestoreEmulator',
  'connectAuthEmulator',
  'localhost',
  'demo-api-key',
  '[emulator]',
  '127.0.0.1',
  'demo-vibe',
  '__login',
  'emulatorLogin',
  'installEmulatorLogin',
  'VITE_USE_EMULATOR',
]
// Firebase SDK 내부에 원래 들어 있는 문자열은 검사 전에 제거한다 (우리 코드만 잡기 위함)
//  - 경고 문구 "...connectFirestoreEmulator(), emulator host will be used" (함수 호출이 아님)
//  - SDK 기본값 "http://localhost" 상수 (따옴표까지 일치하는 문자열 리터럴만 제거해
//    "http://localhost:9099" 같은 포트 붙은 주소는 그대로 잡힌다)
const SDK_INTERNAL = [
  /connectFirestoreEmulator\(\)/g,
  /connectAuthEmulator\(\)/g,
  /(["'`])http:\/\/localhost\1/g,
]
const TEXT_EXT = /\.(js|mjs|css|html|map|json|webmanifest|txt)$/

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else yield p
  }
}

const hits = []
let scanned = 0
for (const file of walk(dist)) {
  if (!TEXT_EXT.test(file)) continue
  scanned++
  let text = readFileSync(file, 'utf8')
  for (const re of SDK_INTERNAL) text = text.replace(re, '')
  for (const word of FORBIDDEN) {
    if (text.includes(word)) hits.push(`${file.replace(dist + '/', '')}: ${word}`)
  }
}

if (hits.length) {
  console.error('[check-bundle] 실패: 운영 산출물에 에뮬레이터 관련 문자열이 있습니다')
  for (const h of hits) console.error(`  - ${h}`)
  process.exit(1)
}
console.log(`[check-bundle] 통과 (${scanned}개 파일 검사, 금지 문자열 ${FORBIDDEN.length}종)`)
