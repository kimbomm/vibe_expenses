/** 셸 안에서 lazy 화면 청크가 도착하기 전 표시. 셸 로딩(ShellLoading)과 같이 화면 중앙에 둬서 글자가 점프하지 않는다 */
export function ScreenLoading() {
  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
      <div className="text-muted-foreground">로딩 중...</div>
    </div>
  )
}
