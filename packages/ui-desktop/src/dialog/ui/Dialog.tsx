import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Button } from '../../button'
import { useOverlayBehavior } from '../../overlay'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

const Dialog = ({ open, onOpenChange, children }: DialogProps) => {
  const panelRef = React.useRef<HTMLDivElement>(null)
  // Esc로 닫기, 포커스 가둠, 닫으면 열었던 요소로 포커스 복귀
  useOverlayBehavior(open, () => onOpenChange(false), panelRef)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="relative z-50 flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-lg bg-background shadow-lg outline-hidden"
      >
        {children}
      </div>
    </div>
  )
}

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('space-y-1.5 flex flex-col p-6 pb-4 text-center sm:text-left', className)}
    {...props}
  />
)

const DialogTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h2
      ref={ref}
      className={cn('text-lg leading-none font-semibold tracking-tight', className)}
      {...props}
    />
  )
)
DialogTitle.displayName = 'DialogTitle'

const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
))
DialogDescription.displayName = 'DialogDescription'

const DialogContent = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => <div className={cn('flex-1 overflow-y-auto p-6 pt-0', className)}>{children}</div>

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'flex flex-col-reverse p-6 pt-0 sm:space-x-2 sm:flex-row sm:justify-end',
      className
    )}
    {...props}
  />
)

const DialogClose = ({ onClose }: { onClose: () => void }) => (
  <Button
    variant="ghost"
    size="icon"
    className="absolute top-4 right-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden"
    onClick={onClose}
  >
    <X className="h-4 w-4" />
    <span className="sr-only">닫기</span>
  </Button>
)

export {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogContent,
  DialogFooter,
  DialogClose,
}
