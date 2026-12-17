import { cn } from '@vibe/core/lib/utils'

/** 단축키 표시(ShortcutHint). 키 하나당 한 칸 */
export function Kbd({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border bg-background px-1 font-sans text-caption font-medium text-muted-foreground',
        className
      )}
    >
      {children}
    </kbd>
  )
}
