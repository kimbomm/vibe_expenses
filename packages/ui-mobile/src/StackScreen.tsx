import { useEffect, useRef, type ReactNode } from 'react'
import { AppBar } from './AppBar'
import { pushSheetEntry } from './internal/sheetHistory'

interface StackScreenProps {
  open: boolean
  /** 앱 바 뒤로 화살표, 기기 뒤로가기, Esc가 모두 이 함수를 부른다 */
  onClose: () => void
  title: ReactNode
  /** 앱 바 오른쪽 아이콘(이전·다음 날 화살표 등) */
  actions?: ReactNode
  children: ReactNode
}

/**
 * 탭 화면 위에 쌓이는 화면(예: 내역의 날짜 상세). 라우트를 늘리지 않고 같은 화면 안에서 앱 바(뒤로 화살표)와
 * 본문을 덮는다. 하단 탭 바는 가리지 않는다. 기기 뒤로가기로 닫히고, 코드로 닫으면 쌓은 기록을 걷어 낸다.
 * 시트·확인 시트는 이 화면 위에 뜬다.
 */
export function StackScreen({ open, onClose, title, actions, children }: StackScreenProps) {
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const release = pushSheetEntry(() => onCloseRef.current())
    ref.current?.focus({ preventScroll: true })
    return () => release()
  }, [open])

  if (!open) return null

  return (
    <div
      ref={ref}
      role="region"
      aria-label={typeof title === 'string' ? title : undefined}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
      className="fixed inset-x-0 top-0 bottom-tabbar z-scrim flex flex-col overflow-y-auto overscroll-contain bg-background outline-hidden"
    >
      <AppBar variant="stack" title={title} onBack={onClose} actions={actions} />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  )
}
