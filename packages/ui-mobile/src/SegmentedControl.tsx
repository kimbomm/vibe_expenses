import { cn } from '@vibe/core/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** 스크린 리더용 그룹 이름 */
  label: string
}

/** 2~4칸 선택. 칸 높이 44px(터치 대상 44px 이상) + 위아래 여백 4px */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-xl bg-secondary p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-11 rounded-lg text-body-d font-medium transition-colors duration-(--motion-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              checked
                ? 'bg-background font-bold text-foreground shadow-sm'
                : 'text-muted-foreground'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
