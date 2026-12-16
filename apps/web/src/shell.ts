import type { ComponentType } from 'react'
import { shellKind, type ShellKind } from './shared/config/shell'

/**
 * 판별된 셸 하나만 import()로 내려받는다. 두 셸을 정적으로 import하면 청크가 합쳐지므로
 * 이 파일 밖에서 @vibe/mobile, @vibe/desktop을 정적 import하지 않는다 (ESLint가 막는다).
 */
// 삼항식 안에 import() 두 개를 함께 쓰면 Vite가 두 셸의 modulepreload 목록을 합쳐 모바일이 desktop 청크까지
// 내려받는다. import()마다 별도 함수로 감싸야 각자의 preload만 붙는다
const loaders: Record<ShellKind, () => Promise<{ default: ComponentType }>> = {
  mobile: () => import('@vibe/mobile/shell'),
  desktop: () => import('@vibe/desktop/shell'),
}

export const shellPromise = loaders[shellKind]()
