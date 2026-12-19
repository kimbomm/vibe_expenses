/** recharts를 가져오지 않는 차트 공통 값. 차트 파일은 지연 로드라 값은 여기서 가져온다 */
export const DONUT_SIZE = 144

export type DonutSlice = {
  name: string
  amount: number
  /** CSS 색(chart-1~6 변수 등) */
  color: string
}
