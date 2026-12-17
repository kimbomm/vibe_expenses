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
// 셸 청크 찾기. 셸 파일과 화면 청크가 같은 컴포넌트(ui-mobile 등)를 정적으로 가져오면 Rollup이 그 컴포넌트를
// 셸 청크에 합치고, 이 경우 manifest 키가 소스 경로가 아니라 `_shell-해시.js`가 된다. 그래서 키 대신
// 엔트리가 import()하는 셸 후보 중 자기 패키지의 화면(packages/<셸>/src/)을 import()하는 쪽을 찾는다
const shellCandidates = (entry ? (manifest[entry[0]].dynamicImports ?? []) : [])
  .filter((k) => manifest[k].name === 'shell')
  .map((k) => [k, manifest[k]])
const findShell = (pkg) =>
  shellCandidates.find(
    ([k, v]) =>
      k.endsWith(`packages/${pkg}/src/shell.tsx`) ||
      (v.dynamicImports ?? []).some((d) => d.includes(`packages/${pkg}/src/`))
  )
const shells = { mobile: findShell('mobile'), desktop: findShell('desktop') }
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

// modulepreload 검사: Vite는 import() 호출마다 미리 받을 파일 목록(__vite__mapDeps)을 붙인다.
// 삼항식 안에 import()를 둘 다 두면 목록이 합쳐져 모바일이 desktop 청크를 미리 내려받는다(실제로 겪은 문제)
const entryJs = readFileSync(join(dist, manifest[entry[0]].file), 'utf8')
const table = entryJs.match(/\(m\.f\|\|\(m\.f=\[([^\]]*)\]\)\)/)?.[1]
const depFiles = table ? [...table.matchAll(/"([^"]+)"/g)].map((m) => m[1]) : null
if (!depFiles) {
  console.error(
    '[check-shells] 실패: 엔트리에서 __vite__mapDeps 표를 찾지 못했습니다 (Vite 출력 형식 변경?)'
  )
  failed = true
} else {
  const shellFile = (name) => manifest[shells[name][0]].file
  for (const [name, other] of [
    ['mobile', 'desktop'],
    ['desktop', 'mobile'],
  ]) {
    const re = new RegExp(
      `import\\("\\./${shellFile(name).split('/').pop()}"\\)[^;{}]*?__vite__mapDeps\\(\\[([\\d,]*)\\]\\)`
    )
    const idx = entryJs.match(re)?.[1]
    if (idx === undefined) {
      console.error(
        `[check-shells] 실패: 엔트리에서 ${name} 셸의 import()와 preload 목록을 찾지 못했습니다`
      )
      failed = true
      continue
    }
    const preload = idx
      .split(',')
      .filter(Boolean)
      .map((i) => depFiles[Number(i)])
    console.log(`[check-shells] ${name} import()가 미리 받는 파일: ${preload.join(', ')}`)
    if (preload.includes(shellFile(other))) {
      console.error(
        `[check-shells] 실패: ${name} import()가 ${other} 셸 청크를 미리 받습니다 (삼항식 안 import() 금지)`
      )
      failed = true
    }
  }
}

// lazy 화면 청크 검사: 셸 안에서 React.lazy로 나눈 화면(packages/desktop|mobile/src/pages/*)이
// 정적으로 반대 셸의 파일을 끌어오지 않는지, 그리고 대시보드 화면이 첫 진입 때 추가로 받는 크기를 본다
const srcOf = (k) => manifest[k].src ?? k
const shellOf = (k) =>
  srcOf(k).includes('packages/desktop/')
    ? 'desktop'
    : srcOf(k).includes('packages/mobile/')
      ? 'mobile'
      : null
for (const k of Object.keys(manifest)) {
  const side = shellOf(k)
  if (!side) continue
  for (const dep of staticClosure(k)) {
    const depSide = shellOf(dep)
    if (depSide && depSide !== side) {
      console.error(
        `[check-shells] 실패: ${srcOf(k)} 가 반대 셸 파일 ${srcOf(dep)} 를 정적으로 가져옵니다`
      )
      failed = true
    }
  }
}
for (const name of ['mobile', 'desktop']) {
  const dash = Object.keys(manifest).find((k) => k.endsWith(`DashboardPage.${name}.tsx`))
  if (!dash) continue
  const loaded = staticClosure(shells[name][0], new Set(base))
  const extra = files(staticClosure(dash)).filter((f) => !files(loaded).includes(f))
  const total = extra.reduce((sum, f) => sum + size(f), 0)
  console.log(`[check-shells] ${name} 대시보드 진입 시 추가 JS: ${extra.length}개, ${kb(total)}`)
}

// xlsx 검사: 목록·대시보드 등 일반 화면이 xlsx 청크를 정적으로 받으면 안 된다(내보내기·가져오기 동작 때 동적으로 받는다)
const xlsxKey = Object.keys(manifest).find((k) => manifest[k].file.includes('/xlsx-'))
if (xlsxKey) {
  for (const k of Object.keys(manifest)) {
    if (!/pages\/.*Page\.(desktop|mobile)\.tsx$/.test(k)) continue
    if (staticClosure(k).has(xlsxKey)) {
      console.error(`[check-shells] 실패: ${srcOf(k)} 가 xlsx 청크를 정적으로 가져옵니다`)
      failed = true
    }
  }
}
if (failed) process.exit(1)
console.log('[check-shells] 통과: 두 셸 청크는 서로의 정적 의존에 없습니다')
