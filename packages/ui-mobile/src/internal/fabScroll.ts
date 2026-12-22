/** 이만큼 움직여야 방향이 바뀐 것으로 본다(손떨림·관성 스크롤의 작은 되튐 무시) */
export const FAB_SCROLL_THRESHOLD = 8

export interface FabScrollStep {
  /** true 숨김, false 보임, null 그대로 */
  hidden: boolean | null
  /** 다음 판단의 기준 위치 */
  anchor: number
}

/**
 * 스크롤 한 번의 결과. 기준 위치(anchor)에서 THRESHOLD 넘게 내려가면 숨기고 올라가면 보인다.
 * 기준이 아직 없으면(첫 이벤트) 그 위치를 기준으로만 삼는다. iOS 바운스처럼 범위를 벗어난
 * 위치(음수, max 초과)는 범위 안으로 맞춰 되튐이 방향 전환으로 읽히지 않게 한다.
 */
export function stepFabScroll(anchor: number | null, top: number, max: number): FabScrollStep {
  const clamped = Math.min(Math.max(top, 0), Math.max(max, 0))
  if (anchor === null) return { hidden: clamped <= 0 ? false : null, anchor: clamped }
  if (clamped <= 0) return { hidden: false, anchor: clamped }
  if (clamped - anchor > FAB_SCROLL_THRESHOLD) return { hidden: true, anchor: clamped }
  if (anchor - clamped > FAB_SCROLL_THRESHOLD) return { hidden: false, anchor: clamped }
  return { hidden: null, anchor }
}
