// 앱 아이콘·파비콘 PNG를 SVG 원본에서 다시 만든다. 영구 의존성을 늘리지 않으려고 sharp는 임시 폴더에 설치한다.
// 실행: node scripts/generateIcons.mjs
// 원본: scripts/icons/hanjigap-app.svg(512 정사각, 모서리 없음), apps/web/public/favicon.svg(둥근 타일, 단순화)
// 앱 아이콘 그림은 중앙 지름 80% 안에 있어 any, maskable, iOS(180)에 같은 SVG를 쓴다.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(root, 'apps/web/public')
const appSvg = readFileSync(join(root, 'scripts/icons/hanjigap-app.svg'))
const faviconSvg = readFileSync(join(publicDir, 'favicon.svg'))

const toolDir = join(tmpdir(), 'hanjigap-icon-tools')
if (!existsSync(join(toolDir, 'node_modules/sharp'))) {
  mkdirSync(toolDir, { recursive: true })
  writeFileSync(join(toolDir, 'package.json'), '{"private":true}')
  execFileSync('npm', ['install', 'sharp', '--no-audit', '--no-fund'], {
    cwd: toolDir,
    stdio: 'inherit',
  })
}
const sharp = createRequire(join(toolDir, 'package.json'))('sharp')

// 작은 크기 안티앨리어싱을 위해 SVG에서 직접 해당 크기로 래스터화한다(density로 선명도 확보)
const render = async (svg, size, out) => {
  const density = Math.max(72, (72 * size * 2) / 512)
  await sharp(svg, { density }).resize(size, size).png({ compressionLevel: 9 }).toFile(out)
  console.log('wrote', out.replace(root + '/', ''))
}

await render(appSvg, 180, join(publicDir, 'icons/apple-touch-icon.png'))
await render(appSvg, 192, join(publicDir, 'icons/icon-192.png'))
await render(appSvg, 512, join(publicDir, 'icons/icon-512.png'))
await render(appSvg, 512, join(publicDir, 'icons/icon-maskable-512.png'))
await render(faviconSvg, 32, join(publicDir, 'favicon-32.png'))
