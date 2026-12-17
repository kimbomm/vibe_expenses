import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

// 열려 있는 오버레이 순서. 맨 위 오버레이만 Esc와 Tab을 처리한다(드로어 위 확인 다이얼로그 등)
const stack: symbol[] = []

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0
  )
}

/**
 * 모달·드로어 공통 키보드 동작.
 * - Esc로 닫기(맨 위 오버레이만)
 * - 포커스를 안에 가두기(Tab 순환)
 * - 열릴 때 안으로 포커스 이동, 닫히면 열었던 요소로 복귀
 */
export function useOverlayBehavior(
  open: boolean,
  onClose: () => void,
  containerRef: RefObject<HTMLElement | null>
) {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const container = containerRef.current
    if (!container) return

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const id = Symbol('overlay')
    stack.push(id)

    // autoFocus 등으로 이미 안에 포커스가 있으면 그대로 둔다
    if (!container.contains(document.activeElement)) {
      const target =
        container.querySelector<HTMLElement>('[data-autofocus]') ??
        getFocusable(container)[0] ??
        container
      target.focus()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = getFocusable(container)
      if (items.length === 0) {
        event.preventDefault()
        container.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !container.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !container.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const index = stack.indexOf(id)
      if (index >= 0) stack.splice(index, 1)
      if (opener && opener.isConnected) opener.focus()
    }
  }, [open, containerRef])
}
