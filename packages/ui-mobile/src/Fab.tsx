import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@vibe/core/lib/utils'
import { stepFabScroll } from './internal/fabScroll'

interface FabProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string
  children: ReactNode
}

/**
 * 스크롤 방향을 본다. 아래로 내리면 true(숨김), 위로 올리거나 맨 위면 false.
 * 화면 안의 어떤 스크롤 영역(문서, 쌓이는 화면)이든 capture로 받고, 영역마다 기준 위치를 따로 둔다.
 */
function useHideOnScrollDown(): boolean {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const anchors = new WeakMap<object, number>()
    const doc = document.scrollingElement ?? document.documentElement
    // 첫 스크롤부터 방향을 알 수 있게 문서의 현재 위치를 기준으로 잡아 둔다
    anchors.set(document, doc.scrollTop)
    const onScroll = (event: Event) => {
      const target = event.target
      const el = target instanceof Element ? target : doc
      const key = target instanceof Element ? target : document
      const max = el.scrollHeight - el.clientHeight
      const step = stepFabScroll(anchors.get(key) ?? null, el.scrollTop, max)
      anchors.set(key, step.anchor)
      if (step.hidden !== null) setHidden(step.hidden)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  }, [])
  return hidden
}

/**
 * 탭 루트(홈·내역·자산)의 거래·자산 추가 버튼. 탭 바 위 16px 이상 띄운다(레이어 fab 40).
 * 아래로 스크롤하면 숨기고(행 오른쪽 금액을 가리지 않게) 위로 스크롤하면 다시 보인다.
 * 이 버튼이 있는 화면은 스크롤 영역 하단 여백을 pb-fab-clearance(88px) 이상 둔다.
 */
export function Fab({ label, className, children, ...props }: FabProps) {
  const hidden = useHideOnScrollDown()
  return (
    <button
      type="button"
      aria-label={label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={cn(
        'fixed right-4 bottom-[calc(var(--spacing-tabbar)+16px)] z-fab flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-fab focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden active:scale-95',
        'transition-[transform,opacity] duration-150 motion-reduce:transition-none',
        hidden && 'pointer-events-none translate-y-20 opacity-0',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
