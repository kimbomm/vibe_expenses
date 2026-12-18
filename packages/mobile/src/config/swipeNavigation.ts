/**
 * react-swipeable `delta` — 스와이프로 인식되는 최소 이동 거리(px).
 * 값을 키우면 더 길게 밀어야 하고, 줄이면 짧은 제스처에도 반응합니다.
 *
 * 날짜 이동은 앱 바 화살표로만 하므로 날짜 스와이프는 없다(거래 행의 왼쪽 밀기와 충돌하지 않도록).
 * 거래 행 스와이프는 @vibe/ui-mobile/SwipeRow가 맡는다.
 */

/** 거래 캘린더: 좌우 스와이프로 월 변경 */
export const MONTH_SWIPE_MIN_DISTANCE_PX = 60

export const monthSwipeDelta = {
  left: MONTH_SWIPE_MIN_DISTANCE_PX,
  right: MONTH_SWIPE_MIN_DISTANCE_PX,
} as const
