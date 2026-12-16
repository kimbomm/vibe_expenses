/** 셸 청크가 도착하기 전 표시. index.html의 #root 안 로딩 표시와 같은 모양이라 화면이 바뀌지 않는다 */
export function ShellLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-muted-foreground">로딩 중...</div>
    </div>
  )
}
