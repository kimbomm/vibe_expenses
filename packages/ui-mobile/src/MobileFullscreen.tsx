import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { IconButton } from './IconButton'

interface MobileFullscreenProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

export function MobileFullscreen({
  open,
  title,
  onClose,
  children,
  footer,
}: MobileFullscreenProps) {
  if (!open) {
    return null
  }

  return (
    <div className="fixed inset-0 z-scrim flex flex-col bg-background">
      <div className="flex items-center gap-4 border-b p-4">
        <IconButton label="뒤로" onClick={onClose}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 pb-24">{children}</div>
      {footer ? (
        <div className="fixed right-0 bottom-0 left-0 border-t bg-background p-4">{footer}</div>
      ) : null}
    </div>
  )
}
