import type { CategorySlice } from './summarizeStatistics'

/**
 * 통계 도넛·표 색 매핑(순수 함수). 두 셸이 같은 규칙을 쓴다.
 * 금액 순위로 상위 5개에 chart-1~5를 주고 나머지는 모두 chart-6(회색)이다.
 * 이름 해시를 쓰지 않으므로 한 화면에서 서로 다른 카테고리가 같은 색(chart-1~5)을 받지 않는다.
 * 색은 번호(1~6)만 돌려주고, 번호를 `--chart-N` 토큰에 연결하는 일은 화면이 한다.
 */

/** 색을 따로 받는 상위 항목 수. 그 아래는 "기타"(chart-6) */
export const CHART_NAMED_COUNT = 5
/** 사용하는 색 수(chart-1~6) */
export const CHART_COLOR_COUNT = CHART_NAMED_COUNT + 1
/** 도넛에서 나머지를 묶은 조각의 키 */
export const CHART_OTHER_KEY = '__other__'

export interface ColoredSlice extends CategorySlice {
  /** 색 번호 1~6(chart-N). 상위 5개는 1~5, 나머지는 6 */
  colorIndex: number
}

/** 금액 큰 순서로 정렬된 조각에 색 번호를 붙인다 */
export function assignChartColors(slices: readonly CategorySlice[]): ColoredSlice[] {
  return slices.map((slice, index) => ({
    ...slice,
    colorIndex: Math.min(index + 1, CHART_COLOR_COUNT),
  }))
}

export interface DonutSlice {
  /** 호버 강조용 키. 묶은 조각은 CHART_OTHER_KEY */
  key: string
  name: string
  amount: number
  colorIndex: number
}

/** 도넛 조각: 상위 5개 + 나머지를 묶은 "기타 N개". 6개 이하면 묶지 않는다 */
export function toDonutSlices(colored: readonly ColoredSlice[]): DonutSlice[] {
  const one = (s: ColoredSlice): DonutSlice => ({
    key: s.name,
    name: s.name,
    amount: s.amount,
    colorIndex: s.colorIndex,
  })
  if (colored.length <= CHART_COLOR_COUNT) return colored.map(one)
  const rest = colored.slice(CHART_NAMED_COUNT)
  return [
    ...colored.slice(0, CHART_NAMED_COUNT).map(one),
    {
      key: CHART_OTHER_KEY,
      name: `기타 ${rest.length}개`,
      amount: rest.reduce((sum, s) => sum + s.amount, 0),
      colorIndex: CHART_COLOR_COUNT,
    },
  ]
}

/** 표 행(이름)이 가리키는 도넛 조각 키 */
export function donutKeyOf(colored: readonly ColoredSlice[], name: string): string {
  if (colored.length <= CHART_COLOR_COUNT) return name
  const index = colored.findIndex((s) => s.name === name)
  return index >= 0 && index < CHART_NAMED_COUNT ? name : CHART_OTHER_KEY
}
