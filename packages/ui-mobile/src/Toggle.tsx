import { cn } from '@vibe/core/lib/utils'

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** 스크린 리더용 이름 */
  label: string
  disabled?: boolean
  /** 설명·상태 문구("준비 중" 등)의 id */
  describedBy?: string
}

/** 보이는 크기는 52x32, 눌리는 영역은 60x44 */
export function Toggle({ checked, onChange, label, disabled, describedBy }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className="inline-flex h-touch-min w-15 flex-none items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
    >
      <span
        className={cn(
          'relative h-8 w-13 rounded-full transition-colors duration-(--motion-fast)',
          disabled
            ? checked
              ? 'bg-muted-foreground'
              : 'bg-muted ring-1 ring-muted-foreground/50 ring-inset'
            : checked
              ? 'bg-primary'
              : 'bg-input'
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] left-[3px] h-[26px] w-[26px] rounded-full shadow-sm transition-transform duration-(--motion-fast)',
            disabled && !checked ? 'bg-muted-foreground' : 'bg-white',
            checked && 'translate-x-5'
          )}
        />
      </span>
    </button>
  )
}
