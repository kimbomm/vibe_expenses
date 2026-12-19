import { Check } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'

export interface RadioCardOption<T extends string> {
  value: T
  label: string
  description?: string
}

interface RadioCardGroupProps<T extends string> {
  options: RadioCardOption<T>[]
  value: T
  onChange: (value: T) => void
  /** 스크린 리더용 그룹 이름 */
  label: string
  disabled?: boolean
}

/** 설명이 붙은 선택 카드(권한 변경 등). 고른 카드는 테두리 + 체크 + 굵은 글자로 구분한다 */
export function RadioCardGroup<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled,
}: RadioCardGroupProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
      {options.map((option) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex min-h-14 w-full items-start gap-3 rounded-2xl border p-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-40',
              checked ? 'border-primary-ink bg-primary/10' : 'bg-card'
            )}
          >
            <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center">
              {checked ? <Check className="h-5 w-5 text-primary-ink" aria-hidden="true" /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block text-body-m', checked ? 'font-bold' : 'font-medium')}>
                {option.label}
              </span>
              {option.description ? (
                <span className="block text-label text-muted-foreground">{option.description}</span>
              ) : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}
