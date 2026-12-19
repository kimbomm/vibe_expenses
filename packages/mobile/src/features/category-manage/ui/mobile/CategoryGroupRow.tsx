import { ChevronDown, Lock, MoreHorizontal, Pencil, Plus } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import type { CategoryGroupView } from '@vibe/core/features/category-manage/lib/categoryRules'

export const CATEGORY_GROUP_ROW_HEIGHT = 56

interface CategoryGroupRowProps {
  group: CategoryGroupView
  expanded: boolean
  canEdit: boolean
  onToggle: () => void
  onMore: () => void
  onEditSub: (subName: string) => void
  onAddSub: () => void
  /** 잠긴(부채) 대분류의 이유 아래에 붙는 영역(자산 화면 연결) */
  lockedAction?: React.ReactNode
}

/** 대분류 접고 펼치는 행. 펼치면 소분류 행(연필)과 "소분류 추가" 행이 나온다 */
export function CategoryGroupRow({
  group,
  expanded,
  canEdit,
  onToggle,
  onMore,
  onEditSub,
  onAddSub,
  lockedAction,
}: CategoryGroupRowProps) {
  const subCount = group.subcategories.length
  const writable = canEdit && !group.locked
  // 부채 대분류는 잠겨도 소분류는 편집할 수 있다(옛 화면과 같은 동작)
  const subWritable = canEdit

  return (
    <div>
      <div className="flex items-center" style={{ minHeight: CATEGORY_GROUP_ROW_HEIGHT }}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={`${group.name}, 소분류 ${subCount}개, ${expanded ? '접기' : '펼치기'}`}
          className="flex min-w-0 flex-1 items-center gap-3 self-stretch px-4 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset active:bg-accent"
        >
          <span
            className={cn('h-3 w-3 flex-none rounded-full', group.color.bgClass)}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate text-body-m font-bold">{group.name}</span>
          <span className="flex-none text-body-d text-muted-foreground">{subCount}개</span>
          <ChevronDown
            className={cn(
              'h-5 w-5 flex-none text-muted-foreground transition-transform duration-(--motion-fast)',
              expanded && 'rotate-180'
            )}
            aria-hidden="true"
          />
        </button>
        {group.locked ? (
          <span className="grid h-touch-min w-touch-min flex-none place-items-center text-muted-foreground">
            <Lock className="h-4 w-4" aria-label="잠긴 카테고리" role="img" />
          </span>
        ) : writable ? (
          <IconButton label={`${group.name} 더보기`} aria-haspopup="dialog" onClick={onMore}>
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </IconButton>
        ) : (
          <span className="w-2 flex-none" />
        )}
      </div>

      {expanded ? (
        <div className="bg-secondary/40">
          {group.locked && group.lockReason ? (
            <div className="space-y-2 px-4 py-3">
              <p className="text-label text-muted-foreground">{group.lockReason}</p>
              {lockedAction}
            </div>
          ) : null}
          <ul className="divide-y">
            {group.subcategories.map((sub) => (
              <li key={sub.name} className="flex min-h-12 items-center pl-10">
                <span
                  className={cn('mr-3 h-2 w-2 flex-none rounded-full', sub.color.bgClass)}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-body-m">{sub.name}</span>
                {subWritable ? (
                  <IconButton label={`${sub.name} 수정`} onClick={() => onEditSub(sub.name)}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                ) : null}
              </li>
            ))}
          </ul>
          {subCount === 0 ? (
            <p className="py-3 pl-10 text-body-d text-muted-foreground">소분류가 없어요</p>
          ) : null}
          {subWritable ? (
            <button
              type="button"
              onClick={onAddSub}
              className="flex min-h-12 w-full items-center gap-2 border-t pl-10 text-body-m font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset active:bg-accent"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              소분류 추가
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
