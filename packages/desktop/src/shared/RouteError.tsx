/** router errorElement: 새 버전 배포로 화면 청크를 못 받았거나 화면이 오류를 낸 경우의 안내 */
export function RouteError() {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-lg font-bold">새 버전이 있거나 화면을 불러오지 못했어요</p>
      <p className="text-sm text-muted-foreground">새로고침하면 최신 화면으로 다시 열려요.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="h-11 rounded-lg bg-primary px-5 font-medium text-primary-foreground"
      >
        새로고침
      </button>
    </div>
  )
}
