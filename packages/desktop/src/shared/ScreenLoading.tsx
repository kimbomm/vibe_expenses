/** 셸 안에서 lazy 화면 청크가 도착하기 전 표시 */
export function ScreenLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="text-muted-foreground">로딩 중...</div>
    </div>
  )
}
