import { Eye } from 'lucide-react'

/** viewer에게 보이는 한 줄 띠. 쓰기 컨트롤은 화면에서 숨긴다 */
export function ViewerBanner({ message = '보기 전용이라 고칠 수 없어요' }: { message?: string }) {
  return (
    <div
      role="status"
      className="flex min-h-9 items-center gap-2 bg-warning-soft px-4 py-1.5 text-label font-medium text-warning"
    >
      <Eye className="h-4 w-4 flex-none" aria-hidden="true" />
      {message}
    </div>
  )
}
