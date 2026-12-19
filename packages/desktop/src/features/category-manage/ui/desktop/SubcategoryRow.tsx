import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import type { ActionResult } from '@vibe/core/lib/actionResult'
import type { CategoryColor } from '@vibe/core/lib/utils/categoryColor'
import { FieldError } from '../../../../shared/FieldError'

const ICON_BTN =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50'

interface SubcategoryRowProps {
  name: string
  color: CategoryColor
  canEdit: boolean
  disabled: boolean
  validate: (name: string) => string | null
  onRename: (name: string) => Promise<ActionResult>
  onDelete: () => void
}

/** 소분류 표 행. 이름을 누르면 그 자리에서 수정(Enter 저장, Esc 취소), 호버·포커스 시 수정·삭제 아이콘 */
export function SubcategoryRow({
  name,
  color,
  canEdit,
  disabled,
  validate,
  onRename,
  onDelete,
}: SubcategoryRowProps) {
  const errorId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [error, setError] = useState<string | null>(null)
  // 저장 중 blur로 중복 저장되지 않게 한다
  const busy = useRef(false)

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  const start = () => {
    if (!canEdit || disabled) return
    setDraft(name)
    setError(null)
    setEditing(true)
  }
  const cancel = () => {
    setEditing(false)
    setError(null)
  }
  const commit = async () => {
    if (busy.current) return
    if (draft.trim() === name) return cancel()
    const invalid = validate(draft)
    if (invalid) return setError(invalid)
    busy.current = true
    const result = await onRename(draft)
    busy.current = false
    if (result.ok) cancel()
    else setError(result.message)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      void commit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      cancel()
    }
  }

  return (
    <li className="group border-b last:border-b-0">
      <div className="flex min-h-12 items-center gap-3 px-4">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color.cssVar }}
        />
        {editing ? (
          <div className="min-w-0 flex-1 py-1.5">
            <input
              ref={inputRef}
              value={draft}
              autoFocus
              autoComplete="off"
              aria-label={`${name} 이름`}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              className={cn(
                'h-9 w-full rounded-md border bg-background px-2 text-body-d focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                error && 'border-expense'
              )}
              onChange={(e) => {
                setDraft(e.target.value)
                setError(null)
              }}
              onKeyDown={onKeyDown}
              onBlur={() => void commit()}
            />
            <FieldError id={errorId} message={error} />
          </div>
        ) : (
          <>
            {canEdit ? (
              <button
                type="button"
                title={name}
                disabled={disabled}
                onClick={start}
                className="min-w-0 flex-1 truncate py-3 text-left text-body-d focus-visible:underline focus-visible:outline-none"
              >
                {name}
              </button>
            ) : (
              <span title={name} className="min-w-0 flex-1 truncate py-3 text-body-d">
                {name}
              </span>
            )}
            {canEdit ? (
              <span className="flex shrink-0 gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                <button
                  type="button"
                  className={ICON_BTN}
                  aria-label={`${name} 이름 수정`}
                  disabled={disabled}
                  onClick={start}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={ICON_BTN}
                  aria-label={`${name} 삭제`}
                  disabled={disabled}
                  onClick={onDelete}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            ) : null}
          </>
        )}
      </div>
    </li>
  )
}
