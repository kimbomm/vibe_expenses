/** 부채 표시. 색이 아니라 글자와 테두리로 구분한다(빨강은 초과·오류 전용) */
export function DebtBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-sm border px-1.5 text-caption leading-5 font-medium text-muted-foreground">
      부채
    </span>
  )
}
