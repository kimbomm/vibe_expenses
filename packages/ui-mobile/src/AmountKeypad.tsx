import { Delete } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import type { AmountKey } from '@vibe/core/lib/utils/amountInput'

interface AmountKeypadProps {
  onKey: (key: AmountKey) => void
  /** 스크린 리더용 그룹 이름 */
  label?: string
  className?: string
}

const KEYS: Array<{ key: AmountKey; text: string; label: string; fn?: boolean }> = [
  { key: '1', text: '1', label: '1' },
  { key: '2', text: '2', label: '2' },
  { key: '3', text: '3', label: '3' },
  { key: '4', text: '4', label: '4' },
  { key: '5', text: '5', label: '5' },
  { key: '6', text: '6', label: '6' },
  { key: '7', text: '7', label: '7' },
  { key: '8', text: '8', label: '8' },
  { key: '9', text: '9', label: '9' },
  { key: '00', text: '00', label: '00', fn: true },
  { key: '0', text: '0', label: '0' },
  { key: 'backspace', text: '', label: '지우기', fn: true },
]

/**
 * 시스템 키보드 대신 쓰는 금액 숫자 키패드(1~9, 00, 0, 지우기). 키 높이 44px.
 * 값은 화면의 금액 표시가 `aria-live`로 읽으므로 키패드는 눌린 키만 알린다.
 */
export function AmountKeypad({ onKey, label = '숫자 키패드', className }: AmountKeypadProps) {
  return (
    <div role="group" aria-label={label} className={cn('grid grid-cols-3 gap-2', className)}>
      {KEYS.map(({ key, text, label: keyLabel, fn }) => (
        <button
          key={key}
          type="button"
          aria-label={keyLabel}
          onClick={() => onKey(key)}
          className={cn(
            'flex h-11 items-center justify-center rounded-xl text-title font-bold tabular-nums transition-colors duration-(--motion-fast) select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:bg-accent',
            fn ? 'bg-secondary text-secondary-foreground' : 'border bg-card text-foreground'
          )}
        >
          {key === 'backspace' ? <Delete className="h-5 w-5" aria-hidden="true" /> : text}
        </button>
      ))}
    </div>
  )
}
