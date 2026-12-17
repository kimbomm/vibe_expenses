import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Button } from '../button'
import { useOverlayBehavior } from '../overlay'

export interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children?: ReactNode
  /** 아래 고정 버튼 줄(저장 등) */
  footer?: ReactNode
  /** 저장 중에는 바깥 클릭과 Esc로 닫히지 않게 한다 */
  dismissible?: boolean
  className?: string
}

/** PC1 오른쪽 드로어(폭 420px). 뒤 화면은 어둡게, Esc·바깥 클릭·X로 닫고 포커스를 가둔다 */
export function Drawer({
  open,
  onOpenChange,
  title,
  children,
  footer,
  dismissible = true,
  className,
}: DrawerProps) {
  const panelRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const close = () => {
    if (dismissible) onOpenChange(false)
  }
  useOverlayBehavior(open, close, panelRef)

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-sheet">
      <div className="vibe-fade-in absolute inset-0 bg-scrim" onClick={close} aria-hidden="true" />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'vibe-drawer-in absolute inset-y-0 right-0 flex w-[420px] max-w-full flex-col border-l bg-background shadow-pop outline-hidden',
          className
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b px-5">
          <h2 id={titleId} className="truncate text-base font-bold">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={close}
            disabled={!dismissible}
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3">
            {footer}
          </div>
        ) : null}
      </aside>
    </div>,
    document.body
  )
}
