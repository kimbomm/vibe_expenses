export interface ToastItem {
  id: number
  message: string
  action?: { label: string; onClick: () => void }
}

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function dismiss(id: number) {
  items = items.filter((item) => item.id !== id)
  emit()
}

/** 화면 어디서든 부를 수 있다. 4초 뒤 사라지고, 한 번에 하나만 보인다. 금액·내역 같은 값은 넣지 않는다 */
export function showToast(message: string, action?: ToastItem['action']) {
  const id = nextId++
  items = [{ id, message, action }]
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

export { dismiss }
