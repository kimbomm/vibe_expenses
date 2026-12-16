import { MOBILE_MEDIA_QUERY } from './breakpoints'

export type ShellKind = 'mobile' | 'desktop'

/**
 * 처음 접속할 때 한 번만 기기를 판별해 고정한다 (CEO 결정, monorepo-migration.md 5.1절 3번).
 * 창 크기 변경·회전으로 셸을 바꾸지 않고, 새로고침하면 다시 판별한다.
 * 모듈 평가 시점에 한 번 계산하므로 이후 호출은 항상 같은 값을 돌려준다.
 */
export const shellKind: ShellKind = window.matchMedia(MOBILE_MEDIA_QUERY).matches
  ? 'mobile'
  : 'desktop'
