import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

interface PopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 패널을 여는 버튼. 버튼 쪽에서 aria-expanded·aria-haspopup을 붙인다 */
  trigger: ReactNode
  children: ReactNode
  /** 패널이 버튼의 어느 쪽에 붙는지 */
  align?: 'start' | 'end'
  /** 패널이 열리는 방향 */
  side?: 'bottom' | 'top'
  className?: string
  panelClassName?: string
}

/**
 * 드롭다운 패널(가계부 전환, 프로필 메뉴). Esc·바깥 클릭·포커스가 밖으로 나가면 닫히고,
 * Esc로 닫으면 포커스가 버튼으로 돌아간다. 모달이 아니라 포커스를 가두지는 않는다
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'start',
  side = 'bottom',
  className,
  panelClassName,
}: PopoverProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const root = rootRef.current
    const onPointerDown = (event: PointerEvent) => {
      if (root && !root.contains(event.target as Node)) onOpenChange(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onOpenChange(false)
      root?.querySelector<HTMLElement>('[aria-haspopup]')?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onOpenChange])

  return (
    <div
      ref={rootRef}
      className={cn('relative', className)}
      onBlur={(event) => {
        // Tab으로 패널 밖의 다른 요소로 나가면 닫는다(relatedTarget이 없는 클릭은 바깥 클릭 처리에 맡긴다)
        const next = event.relatedTarget as Node | null
        if (open && next && !event.currentTarget.contains(next)) {
          onOpenChange(false)
        }
      }}
    >
      {trigger}
      {open ? (
        <div
          className={cn(
            'vibe-pop-in absolute z-sheet min-w-56 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-pop',
            side === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5',
            align === 'start' ? 'left-0' : 'right-0',
            panelClassName
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
