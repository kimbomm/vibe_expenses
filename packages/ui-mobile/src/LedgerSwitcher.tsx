import { Check, Plus, Settings2 } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { BottomSheet } from './BottomSheet'

export interface LedgerSwitcherItem {
  id: string
  name: string
  /** 내 권한 표시용. 예: 소유자, 편집, 보기 */
  roleLabel?: string
}

interface LedgerSwitcherProps {
  open: boolean
  onClose: () => void
  ledgers: LedgerSwitcherItem[]
  currentId?: string | null
  onSelect: (id: string) => void
  /** 가계부 관리(목록) 화면으로 */
  onManage?: () => void
  /** 새 가계부 만들기 */
  onCreate?: () => void
}

/** 앱 바 제목을 누르면 열리는 가계부 전환 시트 */
export function LedgerSwitcher({
  open,
  onClose,
  ledgers,
  currentId,
  onSelect,
  onManage,
  onCreate,
}: LedgerSwitcherProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="가계부 바꾸기">
      <ul className="-mx-4">
        {ledgers.map((ledger) => {
          const current = ledger.id === currentId
          return (
            <li key={ledger.id}>
              <button
                type="button"
                aria-current={current ? 'true' : undefined}
                onClick={() => onSelect(ledger.id)}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 px-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset active:bg-accent',
                  current && 'font-bold'
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-m">{ledger.name}</span>
                  {ledger.roleLabel ? (
                    <span className="block text-label font-normal text-muted-foreground">
                      {ledger.roleLabel}
                    </span>
                  ) : null}
                </span>
                {current ? (
                  <Check className="h-5 w-5 flex-none text-primary-ink" aria-hidden="true" />
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
      {onCreate || onManage ? (
        <div className="-mx-4 mt-1 border-t pt-1">
          {onCreate ? (
            <button
              type="button"
              onClick={onCreate}
              className="flex min-h-14 w-full items-center gap-3 px-4 text-body-m font-medium text-primary-ink active:bg-accent"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />새 가계부 만들기
            </button>
          ) : null}
          {onManage ? (
            <button
              type="button"
              onClick={onManage}
              className="flex min-h-14 w-full items-center gap-3 px-4 text-body-m font-medium active:bg-accent"
            >
              <Settings2 className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              가계부 관리
            </button>
          ) : null}
        </div>
      ) : null}
    </BottomSheet>
  )
}
