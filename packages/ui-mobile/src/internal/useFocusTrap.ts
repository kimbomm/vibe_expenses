import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// 시트가 겹치면(폼 시트 위의 확인 시트) 가장 위의 시트만 포커스를 가둔다
const activeTraps: HTMLElement[] = []

/** 열려 있는 동안 포커스를 container 안에 가두고, 닫으면 열기 전 요소로 돌려준다 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const container = ref.current
    if (!active || !container) return

    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // 키보드가 바로 올라오지 않도록 컨테이너 자체에 포커스한다
    container.focus({ preventScroll: true })
    activeTraps.push(container)

    const focusables = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0
      )

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || activeTraps[activeTraps.length - 1] !== container) return
      const list = focusables()
      if (list.length === 0) {
        event.preventDefault()
        container.focus()
        return
      }
      const first = list[0]
      const last = list[list.length - 1]
      const current = document.activeElement
      const outside = !container.contains(current) || current === container
      if (event.shiftKey && (current === first || outside)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (current === last || outside)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      activeTraps.splice(activeTraps.indexOf(container), 1)
      // 닫히는 순간 포커스가 시트 밖의 다른 칸으로 옮겨져 있으면(고르자마자 다음 칸으로 보낸 경우) 빼앗지 않는다
      const now = document.activeElement
      if (!now || now === document.body || container.contains(now)) {
        previous?.focus?.({ preventScroll: true })
      }
    }
  }, [active, ref])
}
