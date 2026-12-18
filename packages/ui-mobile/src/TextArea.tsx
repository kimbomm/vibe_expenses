import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'
import { cn } from '@vibe/core/lib/utils'

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  hint?: string
  /** 선택 항목 표시 */
  optional?: boolean
}

/** 여러 줄 입력. TextField와 같은 모양, 기본 3줄(글자 16px 미만이면 iOS가 확대한다) */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, error, hint, optional, className, id, rows = 3, ...props },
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
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'w-full resize-none rounded-xl border bg-background px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50',
          error ? 'border-expense' : 'border-input'
        )}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-label text-expense">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-label text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
})
