import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'

export interface SwipeAction {
  key: string
  label: string
  icon: ReactNode
  /** neutral 회색, primary 브랜드 파랑, danger 빨강. 색만으로 구분하지 않도록 아이콘과 라벨 글자가 항상 있다 */
  tone: 'neutral' | 'primary' | 'danger'
  onClick: () => void
}

interface SwipeRowProps {
  actions: SwipeAction[]
  /** 지금 열려 있는지. 한 번에 한 행만 열리도록 목록이 하나의 id로 관리한다 */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** false면 밀리지 않는다(viewer) */
  enabled?: boolean
  /** 행 높이(px). 버튼 높이도 같다 */
  height?: number
  children: ReactNode
}

/** 버튼 한 칸 폭(px). 높이가 64px이라 가로세로 모두 44px 이상이다 */
const ACTION_WIDTH = 64
/** 수평 이동이 이 값을 넘어야 스와이프로 본다. 세로 스크롤이 우선 */
const RECOGNIZE_PX = 16
/** 오른쪽 가장자리에서 시작한 밀기는 무시한다(안드로이드 시스템 뒤로 가기와 충돌 방지) */
const EDGE_PX = 24

const TONE: Record<SwipeAction['tone'], string> = {
  neutral: 'bg-secondary text-secondary-foreground',
  primary: 'bg-primary text-primary-foreground',
  danger: 'bg-expense text-white dark:text-background',
}

/**
 * 왼쪽으로 밀면 버튼이 드러나는 목록 행.
 * 손을 뗄 때 버튼 폭 절반(96px 안팎)을 넘게 밀렸으면 열린 채 고정하고, 아니면 닫는다. 끝까지 밀어도 자동 실행은 없다.
 * 세로 이동이 큰 제스처는 스크롤이 가져가므로(touch-action: pan-y) 스크롤 중에 열리지 않는다.
 * 행 안의 탭(상세 열기)은 children이 처리하고, 열려 있는 동안 행을 누르면 열기 대신 닫힌다.
 */
export function SwipeRow({
  actions,
  open,
  onOpenChange,
  enabled = true,
  height = 64,
  children,
}: SwipeRowProps) {
  const total = actions.length * ACTION_WIDTH
  const openOffset = -total
  const rootRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const gesture = useRef<{
    id: number
    x: number
    y: number
    base: number
    active: boolean
  } | null>(null)
  // 끌고 난 뒤 손가락을 뗄 때 생기는 클릭이 행의 탭으로 처리되지 않게 한다
  const swallowClick = useRef(false)

  // 모션 줄이기 설정이면 이동 없이 바로 열림·닫힘
  const settledOffset = open ? openOffset : 0
  const offset = drag ?? settledOffset

  useEffect(() => {
    if (!open) return
    // 다른 곳을 누르거나 스크롤하면 닫는다(다른 행·FAB·탭 바 포함)
    const close = (event: Event) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return
      onOpenChange(false)
    }
    const closeOnScroll = () => onOpenChange(false)
    document.addEventListener('pointerdown', close, true)
    window.addEventListener('scroll', closeOnScroll, true)
    return () => {
      document.removeEventListener('pointerdown', close, true)
      window.removeEventListener('scroll', closeOnScroll, true)
    }
  }, [open, onOpenChange])

  if (!enabled) return <div style={{ height }}>{children}</div>

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (event.clientX > window.innerWidth - EDGE_PX) return
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      base: settledOffset,
      active: false,
    }
  }

  const onPointerMove = (event: React.PointerEvent) => {
    const g = gesture.current
    if (!g || g.id !== event.pointerId) return
    const dx = event.clientX - g.x
    const dy = event.clientY - g.y
    if (!g.active) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 4) {
        gesture.current = null
        return
      }
      if (Math.abs(dx) < RECOGNIZE_PX) return
      // 닫힌 행을 오른쪽으로 미는 것은 아무 일도 아니다
      if (g.base === 0 && dx > 0) {
        gesture.current = null
        return
      }
      g.active = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const moved = dx - Math.sign(dx) * RECOGNIZE_PX
    setDrag(Math.min(0, Math.max(openOffset, g.base + moved)))
  }

  const finish = (event: React.PointerEvent, cancelled: boolean) => {
    const g = gesture.current
    if (!g || g.id !== event.pointerId) return
    gesture.current = null
    if (!g.active) return
    swallowClick.current = true
    window.setTimeout(() => {
      swallowClick.current = false
    }, 0)
    const finalOffset = drag ?? g.base
    setDrag(null)
    onOpenChange(!cancelled && finalOffset < openOffset / 2)
  }

  const handleClickCapture = (event: React.MouseEvent) => {
    if (swallowClick.current) {
      event.stopPropagation()
      event.preventDefault()
      return
    }
    // 열린 행을 누르면 상세 대신 닫는다(버튼은 제외)
    if (open && !(event.target as HTMLElement).closest('[data-swipe-action]')) {
      event.stopPropagation()
      event.preventDefault()
      onOpenChange(false)
    }
  }

  const style: CSSProperties = {
    transform: `translateX(${offset}px)`,
    touchAction: 'pan-y',
  }

  return (
    <div
      ref={rootRef}
      className="relative overflow-hidden"
      style={{ height }}
      data-swipe-row={open ? 'open' : 'closed'}
    >
      <div className="absolute inset-y-0 right-0 flex" style={{ width: total }} aria-hidden={!open}>
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            data-swipe-action={action.key}
            tabIndex={open ? 0 : -1}
            onClick={() => {
              onOpenChange(false)
              action.onClick()
            }}
            className={cn(
              'flex flex-col items-center justify-center gap-1 text-caption font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset',
              TONE[action.tone]
            )}
            style={{ width: ACTION_WIDTH, height }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>
      <div
        className={cn(
          'relative h-full bg-background',
          drag === null &&
            'transition-transform duration-(--motion-base) ease-out motion-reduce:transition-none'
        )}
        style={style}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finish(event, false)}
        onPointerCancel={(event) => finish(event, true)}
        onClickCapture={handleClickCapture}
      >
        {children}
      </div>
    </div>
  )
}
