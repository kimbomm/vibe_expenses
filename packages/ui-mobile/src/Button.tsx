import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  /** md 48px, sm 44px. 어느 쪽이든 터치 대상 44px 이상 */
  size?: 'md' | 'sm'
  block?: boolean
  /** 저장 중 표시. 로딩 중에는 눌러도 동작하지 않는다 */
  loading?: boolean
}

const VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  outline: 'border border-input bg-background text-foreground',
  ghost: 'text-primary-ink',
  danger: 'bg-expense text-white dark:text-background',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', block, loading, disabled, className, children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex min-w-touch-min items-center justify-center gap-2 rounded-xl font-bold whitespace-nowrap transition-colors duration-(--motion-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden active:opacity-80 disabled:opacity-40',
        size === 'md' ? 'h-12 px-5 text-body-m' : 'h-touch-min px-4 text-body-d',
        block && 'flex w-full',
        VARIANTS[variant],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  )
})
