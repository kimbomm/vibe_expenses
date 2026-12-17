import { useState } from 'react'
import { BookOpen, Check, ChevronsUpDown, Plus } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Popover } from '../popover'

export interface LedgerSwitcherItem {
  id: string
  name: string
  /** 이름 아래 보조 문구. 예: "공유 · 4명" */
  meta?: string
}

interface LedgerSwitcherProps {
  ledgers: LedgerSwitcherItem[]
  currentId: string | null
  collapsed?: boolean
  onSelect: (id: string) => void
  onCreate: () => void
}

/** 사이드바 상단 가계부 전환 드롭다운. 접힌 상태에서는 아이콘만 보인다 */
export function LedgerSwitcher({
  ledgers,
  currentId,
  collapsed = false,
  onSelect,
  onCreate,
}: LedgerSwitcherProps) {
  const [open, setOpen] = useState(false)
  const current = ledgers.find((l) => l.id === currentId)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      panelClassName="w-64"
      trigger={
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          title={collapsed ? (current?.name ?? '가계부 선택') : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-md border bg-background p-2 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
            collapsed && 'h-10 justify-center p-0'
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          {collapsed ? (
            <span className="sr-only">{current?.name ?? '가계부 선택'}</span>
          ) : (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-d font-bold">
                  {current?.name ?? '가계부 선택'}
                </span>
                {current?.meta ? (
                  <span className="block truncate text-caption text-muted-foreground">
                    {current.meta}
                  </span>
                ) : null}
              </span>
              <ChevronsUpDown
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </>
          )}
        </button>
      }
    >
      <div role="menu" aria-label="가계부 전환">
        {ledgers.map((ledger) => {
          const selected = ledger.id === currentId
          return (
            <button
              key={ledger.id}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              onClick={() => {
                setOpen(false)
                if (!selected) onSelect(ledger.id)
              }}
              className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-body-d hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
            >
              <Check
                className={cn('h-4 w-4 shrink-0', selected ? 'text-primary-ink' : 'opacity-0')}
                aria-hidden="true"
              />
              <span className={cn('min-w-0 flex-1 truncate', selected && 'font-bold')}>
                {ledger.name}
              </span>
            </button>
          )
        })}
        {ledgers.length > 0 ? <hr className="my-1 border-border" /> : null}
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpen(false)
            onCreate()
          }}
          className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-body-d hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />새 가계부 만들기
        </button>
      </div>
    </Popover>
  )
}
