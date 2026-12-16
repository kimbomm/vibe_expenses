// 셸 분리 검사: 모바일 셸을 열 때 desktop 셸 청크를, PC 셸을 열 때 mobile 셸 청크를 내려받지 않는지 본다.
// 사용: node scripts/dev/check-shells.mjs [dist 경로]  (기본 apps/web/dist, build.manifest 필요)
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dist = resolve(process.argv[2] ?? 'apps/web/dist')
const manifestPath = join(dist, '.vite/manifest.json')
if (!existsSync(manifestPath)) {
  console.error(`[check-shells] manifest가 없습니다: ${manifestPath} (먼저 빌드하세요)`)
  process.exit(2)
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

const entry = Object.entries(manifest).find(([, v]) => v.isEntry)
const shells = {
  mobile: Object.entries(manifest).find(([k]) => k.endsWith('packages/mobile/src/shell.tsx')),
  desktop: Object.entries(manifest).find(([k]) => k.endsWith('packages/desktop/src/shell.tsx')),
}
if (!entry || !shells.mobile || !shells.desktop) {
  console.error('[check-shells] 실패: 엔트리 또는 셸 청크를 manifest에서 찾지 못했습니다')
  process.exit(1)
}

// 청크가 정적으로 의존하는 파일(imports)을 따라 모은다. dynamicImports는 따라가지 않는다
function staticClosure(key, seen = new Set()) {
  if (seen.has(key)) return seen
  seen.add(key)
  for (const dep of manifest[key].imports ?? []) staticClosure(dep, seen)
  return seen
}
const files = (keys) => [...keys].map((k) => manifest[k].file)
const size = (file) => statSync(join(dist, file)).size
const kb = (n) => `${(n / 1024).toFixed(1)} kB`

const base = staticClosure(entry[0])
let failed = false
for (const [name, other] of [
  ['mobile', 'desktop'],
  ['desktop', 'mobile'],
]) {
  const loaded = staticClosure(shells[name][0], new Set(base))
  const loadedFiles = files(loaded)
  const total = loadedFiles.reduce((sum, f) => sum + size(f), 0)
  console.log(`[check-shells] ${name} 접속 시 JS: ${loadedFiles.length}개, 합계 ${kb(total)}`)
  for (const f of loadedFiles) console.log(`    ${f} ${kb(size(f))}`)
  if (loaded.has(shells[other][0])) {
    console.error(`[check-shells] 실패: ${name}이 ${other} 셸 청크를 정적으로 가져옵니다`)
    failed = true
  }
}
if (base.has(shells.mobile[0]) || base.has(shells.desktop[0])) {
  console.error('[check-shells] 실패: 엔트리가 셸 청크를 정적으로 가져옵니다 (import()여야 함)')
  failed = true
}
if (failed) process.exit(1)
console.log('[check-shells] 통과: 두 셸 청크는 서로의 정적 의존에 없습니다')
