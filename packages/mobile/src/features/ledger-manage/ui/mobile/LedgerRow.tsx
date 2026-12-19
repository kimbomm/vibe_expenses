import { BookOpen, Pencil } from 'lucide-react'
import { Badge } from '@vibe/ui-mobile/Badge'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { ListRow } from '@vibe/ui-mobile/ListRow'
import type { LedgerListItem } from '@vibe/core/features/ledger-manage/model/useLedgerManage'
import { ROLE_LABELS } from '@vibe/core/features/member-manage/lib/memberPolicy'

export const LEDGER_ROW_HEIGHT = 72

interface LedgerRowProps {
  item: LedgerListItem
  /** 행을 누르면 이 가계부로 전환하고 홈으로 */
  onOpen: (id: string) => void
  /** 이름·설명 수정(소유자만 버튼이 보인다) */
  onEdit: (id: string) => void
}

/** 가계부 관리 목록의 행: 아이콘, 이름 + "현재", 내 권한 · 인원. 수정은 소유자에게만 */
export function LedgerRow({ item, onOpen, onEdit }: LedgerRowProps) {
  const role = item.myRole ? ROLE_LABELS[item.myRole] : null
  const description = [role, `${item.memberCount}명`].filter(Boolean).join(' · ')

  return (
    <ListRow
      minHeight={LEDGER_ROW_HEIGHT}
      leading={
        <span
          aria-hidden="true"
          className="grid h-10 w-10 flex-none place-items-center rounded-[10px] bg-primary/15 text-primary-ink"
        >
          <BookOpen className="h-5 w-5" />
        </span>
      }
      title={item.name}
      badge={item.isCurrent ? <Badge tone="brand">현재</Badge> : null}
      description={description}
      onClick={() => onOpen(item.id)}
      action={
        item.canManage ? (
          <IconButton label={`${item.name} 수정`} onClick={() => onEdit(item.id)}>
            <Pencil className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        ) : null
      }
    />
  )
}
