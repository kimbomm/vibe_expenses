import type { KeyboardEvent, ReactNode, Ref } from 'react'
import { Search, X } from 'lucide-react'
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

/**
 * 상단 바 검색 입력. `/` 단축키가 이 칸으로 포커스를 옮긴다(id로 찾는다).
 * 글자를 칠 때는 서버 요청이 없고, Enter로 검색 화면에 보낸다. Esc는 지우고, 비어 있으면 포커스를 푼다
 */
export function TopbarSearchInput({
  id,
  value,
  onChange,
  onSubmit,
  inputRef,
  label = '거래 검색',
  shortcut = '/',
}: {
  id: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  inputRef?: Ref<HTMLInputElement>
  label?: string
  shortcut?: string
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      onSubmit()
    } else if (event.key === 'Escape') {
      if (value) onChange('')
      else event.currentTarget.blur()
    }
  }
  return (
    <div className="relative w-full max-w-sm">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        id={id}
        ref={inputRef}
        type="text"
        role="searchbox"
        aria-label={label}
        aria-keyshortcuts={shortcut}
        autoComplete="off"
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-9 w-full rounded-md border bg-secondary/50 pr-14 pl-9 text-body-d transition-colors placeholder:text-muted-foreground hover:bg-secondary focus-visible:bg-background focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="검색어 지우기"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : (
        <Kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2">
          {shortcut}
        </Kbd>
      )}
    </div>
  )
}
