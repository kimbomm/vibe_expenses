import { Cell, Pie, PieChart } from 'recharts'
import { DONUT_SIZE, type DonutSlice } from './chartTypes'

/** 카테고리 비중 도넛. 조각 사이는 카드 색 선으로 띄운다. recharts는 지연 로드 파일에만 둔다 */
export default function DonutChart({ slices }: { slices: DonutSlice[] }) {
  return (
    <PieChart width={DONUT_SIZE} height={DONUT_SIZE} accessibilityLayer={false}>
      <Pie
        data={slices}
        dataKey="amount"
        nameKey="name"
        innerRadius={44}
        outerRadius={68}
        startAngle={90}
        endAngle={-270}
        stroke="hsl(var(--card))"
        strokeWidth={2}
        isAnimationActive={false}
      >
        {slices.map((s) => (
          <Cell key={s.name} fill={s.color} />
        ))}
      </Pie>
    </PieChart>
  )
}
