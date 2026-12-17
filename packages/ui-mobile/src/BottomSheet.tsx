import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { IconButton } from './IconButton'
import { pushSheetEntry } from './internal/sheetHistory'
import { useFocusTrap } from './internal/useFocusTrap'
import { useScrollLock } from './internal/useScrollLock'

export interface BottomSheetProps {
  open: boolean
  /** 기기 뒤로가기, Esc, 바깥 탭, 닫기 버튼이 모두 이 함수를 부른다 */
  onClose: () => void
  title?: string
  /** 제목 없이 쓸 때 스크린 리더용 이름 */
  ariaLabel?: string
  children: ReactNode
  /** 본문 아래에 붙는 고정 영역(저장 버튼 등). 시트 맨 아래, safe-area 위 */
  footer?: ReactNode
  /** false면 닫을 수 없다(저장 중). 기기 뒤로가기도 시트를 닫지 않고 항목만 다시 쌓는다 */
  dismissible?: boolean
  /** input: 입력 시트, info: 안내·선택, confirm: 확인 */
  kind?: 'input' | 'info' | 'confirm'
}

/**
 * 아래에서 올라오는 시트. 레이어 scrim 50 < sheet 60, safe-area 흡수,
 * 포커스 가둠, Esc·기기 뒤로가기·바깥 탭으로 닫힘.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  ariaLabel,
  children,
  footer,
  dismissible = true,
  kind = 'info',
}: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  const dismissibleRef = useRef(dismissible)
  useEffect(() => {
    onCloseRef.current = onClose
    dismissibleRef.current = dismissible
  })

  // 기기 뒤로가기 = 시트 닫기. 닫을 수 없는 동안(저장 중)에는 뒤로가기를 삼키고 시트를 유지한다
  useEffect(() => {
    if (!open) return
    let release = pushSheetEntry(handleBack)
    function handleBack() {
      if (dismissibleRef.current) {
        onCloseRef.current()
      } else {
        release = pushSheetEntry(handleBack)
      }
    }
    return () => release()
  }, [open])

  useFocusTrap(panelRef, open)
  useScrollLock(open)

  if (!open) return null

  const close = () => {
    if (dismissible) onClose()
  }

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onClick={close}
        className="fixed inset-0 z-scrim bg-scrim transition-opacity duration-(--motion-base) ease-out starting:opacity-0"
      />
      <div
        ref={panelRef}
        role={kind === 'confirm' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            close()
          }
        }}
        className={cn(
          'fixed inset-x-0 bottom-0 z-sheet flex max-h-[90dvh] flex-col rounded-t-sheet bg-background shadow-sheet outline-hidden',
          'transition-transform duration-(--motion-base) ease-out starting:translate-y-full',
          'motion-reduce:transition-opacity motion-reduce:starting:translate-y-0 motion-reduce:starting:opacity-0'
        )}
      >
        <div className="mx-auto mt-2 h-1 w-9 flex-none rounded-full bg-border" aria-hidden="true" />
        {title ? (
          <div className="flex flex-none items-center gap-1 px-2 pt-1">
            <IconButton label="닫기" onClick={close} disabled={!dismissible}>
              <X className="h-5 w-5" aria-hidden="true" />
            </IconButton>
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-title font-bold">
              {title}
            </h2>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
          {children}
        </div>
        {footer ? (
          <div className="flex-none border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : (
          <div className="h-[env(safe-area-inset-bottom)] flex-none" />
        )}
      </div>
    </>,
    document.body
  )
}
