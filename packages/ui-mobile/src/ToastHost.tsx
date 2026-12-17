import { useSyncExternalStore } from 'react'
import { dismiss, getToasts, subscribe } from './internal/toastStore'

/** 셸 레이아웃에 한 번만 둔다 (레이어 toast 70) */
export function ToastHost() {
  const current = useSyncExternalStore(subscribe, getToasts, getToasts)
  const item = current[0]
  if (!item) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--spacing-tabbar)+16px)] z-toast flex justify-center"
    >
      <div className="pointer-events-auto flex min-h-12 max-w-full items-center gap-3 rounded-xl bg-hero px-4 text-body-d font-medium text-slate-50 shadow-pop">
        <span className="min-w-0 flex-1">{item.message}</span>
        {item.action ? (
          <button
            type="button"
            onClick={() => {
              item.action?.onClick()
              dismiss(item.id)
            }}
            className="-mr-2 h-touch-min flex-none rounded-lg px-2 font-bold text-primary-bright"
          >
            {item.action.label}
          </button>
        ) : null}
      </div>
    </div>
  )
}
