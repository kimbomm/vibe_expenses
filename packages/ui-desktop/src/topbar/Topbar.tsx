import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { Kbd } from '../shortcut'

/** 상단 바. 왼쪽에 검색, 오른쪽에 알림·프로필 같은 동작을 둔다 */
export function Topbar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-6">
      <div className="min-w-0 flex-1">{left}</div>
      <div className="flex items-center gap-1">{right}</div>
    </header>
  )
}

/** 검색 자리. 누르면 검색 화면으로 가고, 입력은 거래 검색 화면(PR-5)에서 한다 */
export function TopbarSearch({
  onClick,
  label = '거래 검색',
  shortcut = '/',
}: {
  onClick: () => void
  label?: string
  shortcut?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full max-w-sm items-center gap-2 rounded-md border bg-secondary/50 px-3 text-body-d text-muted-foreground transition-colors hover:bg-secondary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
    >
      <Search className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
      <Kbd className="ml-auto">{shortcut}</Kbd>
    </button>
  )
}
