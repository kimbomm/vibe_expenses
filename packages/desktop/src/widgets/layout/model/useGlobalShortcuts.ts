import { useEffect, useRef } from 'react'

interface ShortcutHandlers {
  onHelp: () => void
  onSearch: () => void
  /** 거래 추가(`N`). 쓰기 권한이 없으면 넘기지 않는다 */
  onNewTransaction?: () => void
  /** `G` 다음에 누르는 키 → 이동 */
  onGoto: Partial<Record<'h' | 't' | 'a' | 's', () => void>>
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.getAttribute('role') === 'textbox'
  )
}

/**
 * PC 전역 단축키: `?` 도움말, `/` 검색, `N` 거래 추가, `G` 다음 `H`·`T`·`A`·`S` 이동.
 * 입력 칸에 글자를 치는 중이거나 드로어·모달이 열려 있으면 동작하지 않는다.
 */
export function useGlobalShortcuts(handlers: ShortcutHandlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    let gArmedUntil = 0

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target)) return
      if (document.querySelector('[aria-modal="true"]')) return

      const key = event.key
      if (Date.now() < gArmedUntil) {
        gArmedUntil = 0
        const go = ref.current.onGoto[key.toLowerCase() as 'h' | 't' | 'a' | 's']
        if (go) {
          event.preventDefault()
          go()
        }
        return
      }

      if (key === '?') {
        event.preventDefault()
        ref.current.onHelp()
      } else if (key === '/') {
        event.preventDefault()
        ref.current.onSearch()
      } else if ((key === 'n' || key === 'N') && ref.current.onNewTransaction) {
        event.preventDefault()
        ref.current.onNewTransaction()
      } else if (key === 'g' || key === 'G') {
        gArmedUntil = Date.now() + 1000
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
}
