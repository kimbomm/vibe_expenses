import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Button } from '../button'
import { useOverlayBehavior } from '../overlay'

export interface ModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** 본문 */
  children?: ReactNode
  /** 오른쪽 아래 버튼 줄. 보통 [취소][주 동작] */
  footer?: ReactNode
  /** md 480px(짧은 폼), sm 440px(확인) */
  size?: 'sm' | 'md'
  /** false면 바깥 클릭과 Esc로 닫히지 않는다(저장 중) */
  dismissible?: boolean
  className?: string
}

/** PC2 다이얼로그. 가운데 모달, 뒤 화면 어둡게. Esc·바깥 클릭·X로 닫고 포커스를 가둔다 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  dismissible = true,
  className,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const close = () => {
    if (dismissible) onOpenChange(false)
  }
  useOverlayBehavior(open, close, panelRef)

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-sheet flex items-center justify-center p-4">
      <div className="vibe-fade-in fixed inset-0 bg-scrim" onClick={close} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          'vibe-pop-in relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-xl border bg-background shadow-pop outline-hidden',
          size === 'sm' ? 'max-w-[440px]' : 'max-w-[480px]',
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
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {description ? (
            <p id={descriptionId} className="mb-3 text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
          {children}
        </div>
        {footer ? (
          <div className="flex h-16 shrink-0 items-center justify-end gap-2 border-t px-5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  )
}
