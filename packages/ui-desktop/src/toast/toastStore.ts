export interface ToastItem {
  id: number
  message: string
  tone: 'default' | 'error'
}

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function dismiss(id: number) {
  items = items.filter((item) => item.id !== id)
  emit()
}

/**
 * 화면 어디서든 부를 수 있다. 4초 뒤 사라지고 한 번에 하나만 보인다.
 * 금액·내역 같은 복호화된 값은 문구에 넣지 않는다
 */
export function showToast(message: string, options?: { tone?: ToastItem['tone'] }) {
  const id = nextId++
  items = [{ id, message, tone: options?.tone ?? 'default' }]
  emit()
  window.setTimeout(() => dismiss(id), 4000)
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getToasts = () => items
