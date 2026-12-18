import { CircleAlert } from 'lucide-react'
import { dismiss, type ToastItem } from './toastStore'

/** 토스트 한 줄의 모양. 처음 토스트가 뜰 때 내려받는다 */
export default function ToastView({ item }: { item: ToastItem }) {
  return (
    <div
      role={item.tone === 'error' ? 'alert' : 'status'}
      className="pointer-events-none fixed inset-x-4 top-4 z-toast flex justify-center"
    >
      <div className="vibe-fade-in pointer-events-auto flex min-h-11 max-w-md items-center gap-3 rounded-xl bg-hero px-4 text-body-d font-medium text-slate-50 shadow-pop">
        {item.tone === 'error' ? (
          <CircleAlert className="h-4 w-4 flex-none text-red-400" aria-hidden="true" />
        ) : null}
        <span className="min-w-0 flex-1">{item.message}</span>
        <button
          type="button"
          onClick={() => dismiss(item.id)}
          className="-mr-2 h-8 flex-none rounded-md px-2 text-label font-bold text-primary-bright hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          닫기
        </button>
      </div>
    </div>
  )
}
