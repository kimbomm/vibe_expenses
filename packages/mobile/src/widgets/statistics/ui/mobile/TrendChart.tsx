import { Bar, BarChart, Cell, ResponsiveContainer, XAxis } from 'recharts'
import type { TrendPoint } from '@vibe/core/features/statistics/lib/summarizeStatistics'

const TREND_CHART_HEIGHT = 160

interface TrendChartProps {
  trend: TrendPoint[]
  /** 막대를 눌러 값을 보는 달의 인덱스 */
  focusIndex: number
  onFocus: (index: number) => void
}

/**
 * 최근 6개월 수입(초록)·지출(브랜드 파랑) 막대. recharts는 이 파일에만 있고 통계 화면에서 지연 로드한다.
 * 막대는 보조 시각 자료다: 읽는 값은 카드의 범례·선택한 달 문구·표(TrendCard)가 맡는다.
 */
export default function TrendChart({ trend, focusIndex, onFocus }: TrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height={TREND_CHART_HEIGHT}>
      <BarChart
        data={trend}
        margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
        barGap={2}
        accessibilityLayer={false}
      >
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
        />
        <Bar
          dataKey="income"
          fill="var(--income)"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
          onClick={(_, index) => onFocus(index)}
        >
          {trend.map((p, i) => (
            <Cell key={p.month} fillOpacity={i === focusIndex ? 1 : 0.75} />
          ))}
        </Bar>
        <Bar
          dataKey="expense"
          fill="hsl(var(--primary))"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
          onClick={(_, index) => onFocus(index)}
        >
          {trend.map((p, i) => (
            <Cell key={p.month} fillOpacity={i === focusIndex ? 1 : 0.75} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
