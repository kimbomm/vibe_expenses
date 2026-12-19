import { useId, useState, type FormEvent } from 'react'
import { Button } from '@vibe/ui-desktop/button'
import { Input } from '@vibe/ui-desktop/input'
import { Label } from '@vibe/ui-desktop/label'
import { Modal } from '@vibe/ui-desktop/modal'
import type { ActionResult } from '@vibe/core/lib/actionResult'
import { FieldError } from '../../../../shared/FieldError'

interface CategoryNameDialogProps {
  open: boolean
  onClose: () => void
  /** 제목. 예: "대분류 추가", "대분류 이름 변경" */
  title: string
  submitLabel: string
  /** 이름 변경이면 기존 이름(입력 초기값) */
  initialName?: string
  /** 이름 검사(통과하면 null) */
  validate: (name: string) => string | null
  /** 이름을 바꾸는 경우의 안내(결정 23) */
  notice?: string
  onSubmit: (name: string) => Promise<ActionResult>
}

/** PC2 이름 입력 다이얼로그(대분류 추가·이름 변경). 열 때마다 새로 시작한다 */
export function CategoryNameDialog({ open, ...rest }: CategoryNameDialogProps) {
  return open ? <Body {...rest} /> : null
}

function Body({
  onClose,
  title,
  submitLabel,
  initialName = '',
  validate,
  notice,
  onSubmit,
}: Omit<CategoryNameDialogProps, 'open'>) {
  const id = useId()
  const [name, setName] = useState(initialName)
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const invalid = validate(name)
  // 처음 열었을 때는 빈 칸 문구를 보이지 않는다
  const message = serverError ?? (touched ? invalid : null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (saving || invalid) return
    if (name.trim() === initialName) return onClose()
    setSaving(true)
    setServerError(null)
    const result = await onSubmit(name)
    setSaving(false)
    if (result.ok) onClose()
    else setServerError(result.message)
  }

  return (
    <Modal
      open
      onOpenChange={(next) => !next && onClose()}
      title={title}
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={saving || (touched && !!invalid)}>
            {saving ? '저장 중...' : submitLabel}
          </Button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={submit} noValidate className="space-y-2">
        <Label htmlFor={id} className="mb-1.5 block">
          이름
        </Label>
        <Input
          id={id}
          value={name}
          autoComplete="off"
          disabled={saving}
          aria-required="true"
          aria-invalid={!!message}
          aria-describedby={message ? `${id}-error` : undefined}
          data-autofocus=""
          onChange={(e) => {
            setName(e.target.value)
            setServerError(null)
          }}
        />
        <FieldError id={`${id}-error`} message={message} />
        {notice ? <p className="text-label text-muted-foreground">{notice}</p> : null}
      </form>
    </Modal>
  )
}
