import type { ComponentType } from 'react'
import { shellKind } from './shared/config/shell'

/**
 * 판별된 셸 하나만 import()로 내려받는다. 두 셸을 정적으로 import하면 청크가 합쳐지므로
 * 이 파일 밖에서 @vibe/mobile, @vibe/desktop을 정적 import하지 않는다 (ESLint가 막는다).
 */
export const shellPromise: Promise<{ default: ComponentType }> =
  shellKind === 'mobile' ? import('@vibe/mobile/shell') : import('@vibe/desktop/shell')
