import { useId, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import type { ActionResult } from '@vibe/core/lib/actionResult'
import { FieldError } from '../../../../shared/FieldError'

interface SubcategoryAddRowProps {
  disabled: boolean
  validate: (name: string) => string | null
  onAdd: (name: string) => Promise<ActionResult>
}

/** 표 맨 아래 "소분류 추가" 행. 이름을 입력하고 Enter 또는 [추가]. 실패하면 입력을 유지한다 */
export function SubcategoryAddRow({ disabled, validate, onAdd }: SubcategoryAddRowProps) {
  const id = useId()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const invalid = validate(name)
    if (invalid) return setError(invalid)
    const result = await onAdd(name)
    if (result.ok) setName('')
    else setError(result.message)
  }

  return (
    <form onSubmit={submit} noValidate className="border-t bg-muted/30 px-4 py-2.5">
      <div className="flex items-center gap-2">
        <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          value={name}
          placeholder="소분류 추가"
          autoComplete="off"
          aria-label="소분류 이름"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
          className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-body-d focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onChange={(e) => {
            setName(e.target.value)
            setError(null)
          }}
        />
        <Button type="submit" size="sm" variant="outline" disabled={disabled || !name.trim()}>
          추가
        </Button>
      </div>
      <div className="pl-6">
        <FieldError id={`${id}-error`} message={error} />
      </div>
    </form>
  )
}
