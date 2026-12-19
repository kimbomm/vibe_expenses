import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { FormSheet } from '@vibe/ui-mobile/FormSheet'
import { TextField } from '@vibe/ui-mobile/TextField'
import { showToast } from '@vibe/ui-mobile/showToast'
import type { ActionResult } from '@vibe/core/lib/actionResult'

interface CategoryNameSheetProps {
  title: string
  /** 입력 칸 이름. 예: 대분류 이름 */
  label: string
  /** 수정이면 현재 이름, 추가면 빈 값 */
  initialName?: string
  /** 소분류에서 소속 대분류(읽기 전용 칸, 이동 기능 없음) */
  parentName?: string
  /** 수정 시트의 안내 문구(결정 23) */
  notice?: string
  /** 통과하면 null, 아니면 칸 아래에 보일 문구 */
  validate: (name: string) => string | null
  /** 성공하면 부모가 시트를 닫는다. 실패하면 문구를 돌려주고 시트·입력은 그대로 둔다 */
  onSubmit: (name: string) => Promise<ActionResult>
  /** 있으면 [삭제] 보조 버튼과 확인 시트가 붙는다 */
  onDelete?: () => Promise<ActionResult>
  deleteTitle?: string
  deleteDescription?: string
  onClose: () => void
}

/** 카테고리 이름 폼 시트(P2). 대분류·소분류 추가와 수정을 같은 모양으로 쓴다 */
export function CategoryNameSheet({
  title,
  label,
  initialName = '',
  parentName,
  notice,
  validate,
  onSubmit,
  onDelete,
  deleteTitle,
  deleteDescription,
  onClose,
}: CategoryNameSheetProps) {
  const [name, setName] = useState(initialName)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const isEdit = initialName !== ''
  const dirty = name !== initialName
  const error = submitted ? (validate(name) ?? undefined) : undefined

  const handleSubmit = async () => {
    setSubmitted(true)
    if (validate(name)) return
    // 바꾼 것이 없으면 저장하지 않는다(쓰기 없음)
    if (isEdit && name.trim() === initialName) {
      onClose()
      return
    }
    setSaving(true)
    try {
      const result = await onSubmit(name)
      if (!result.ok) showToast(result.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setDeleting(true)
    try {
      const result = await onDelete()
      setConfirmingDelete(false)
      if (!result.ok) showToast(result.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <FormSheet
        open
        onClose={onClose}
        onSubmit={handleSubmit}
        title={title}
        submitLabel={isEdit ? '저장' : '추가'}
        submitting={saving}
        dirty={dirty}
        secondaryAction={
          onDelete ? (
            <Button
              variant="outline"
              className="text-expense"
              disabled={saving}
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              삭제
            </Button>
          ) : undefined
        }
      >
        {parentName ? (
          <TextField
            label="대분류"
            value={parentName}
            readOnly
            tabIndex={-1}
            className="opacity-70"
          />
        ) : null}
        <TextField
          label={label}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={error}
          autoComplete="off"
          enterKeyHint="done"
          autoFocus
        />
        {notice ? <p className="text-label text-muted-foreground">{notice}</p> : null}
      </FormSheet>
      {onDelete ? (
        <ConfirmSheet
          open={confirmingDelete}
          onClose={() => setConfirmingDelete(false)}
          onConfirm={handleDelete}
          title={deleteTitle ?? '삭제할까요?'}
          description={deleteDescription}
          confirmLabel="삭제"
          destructive
          loading={deleting}
        />
      ) : null}
    </>
  )
}
