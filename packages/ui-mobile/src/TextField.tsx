import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { cn } from '@vibe/core/lib/utils'

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string
  /** 오류 문구. 있으면 빨간 테두리와 칸 아래 문구를 보인다 */
  error?: string
  hint?: string
  /** 선택 항목 표시 */
  optional?: boolean
}

/** 높이 48px. 글자 15px(16px 미만이면 iOS가 확대해 16px 이상으로 둔다) */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, optional, className, id, ...props },
  ref
) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className={className}>
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-label font-medium text-muted-foreground"
      >
        {label}
        {optional ? ' (선택)' : null}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'h-12 w-full rounded-xl border bg-background px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50',
          error ? 'border-expense' : 'border-input'
        )}
        {...props}
      />
      {error ? (
        <p
          id={`${inputId}-error`}
          data-field-error=""
          className="mt-1.5 text-body-d font-medium text-expense"
        >
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-caption text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
})
