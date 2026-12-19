import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FormSheet } from '@vibe/ui-mobile/FormSheet'
import { TextArea } from '@vibe/ui-mobile/TextArea'
import { TextField } from '@vibe/ui-mobile/TextField'
import { showToast } from '@vibe/ui-mobile/showToast'
import type { ActionResult } from '@vibe/core/lib/actionResult'
import type {
  LedgerFormErrors,
  LedgerFormValues,
} from '@vibe/core/features/ledger-manage/lib/ledgerInput'

interface LedgerFormSheetProps {
  mode: 'create' | 'edit'
  /** 수정일 때 현재 값 */
  initial?: { name: string; description: string }
  validate: (values: LedgerFormValues) => LedgerFormErrors
  /** 성공하면 부모가 시트를 닫는다. 실패하면 문구를 돌려주고 시트·입력은 그대로 둔다 */
  onSubmit: (values: LedgerFormValues) => Promise<ActionResult>
  onClose: () => void
}

/**
 * 가계부 만들기·수정 폼 시트(P2). 이름만 있으면 저장되고 설명은 "설명 추가" 안에 있다.
 * 통화 입력은 없다(KRW 고정). 저장에 실패하면 토스트로 알리고 입력값을 유지한다.
 */
export function LedgerFormSheet({
  mode,
  initial,
  validate,
  onSubmit,
  onClose,
}: LedgerFormSheetProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [descriptionOpen, setDescriptionOpen] = useState((initial?.description ?? '') !== '')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  const values: LedgerFormValues = { name, description }
  const errors = submitted ? validate(values) : {}
  const dirty = name !== (initial?.name ?? '') || description !== (initial?.description ?? '')

  const handleSubmit = async () => {
    setSubmitted(true)
    if (Object.keys(validate(values)).length > 0) return
    // 고친 것이 없으면 저장하지 않는다(쓰기 없음)
    if (mode === 'edit' && !dirty) {
      onClose()
      return
    }
    setSaving(true)
    try {
      const result = await onSubmit(values)
      if (!result.ok) showToast(result.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormSheet
      open
      onClose={onClose}
      onSubmit={handleSubmit}
      title={mode === 'create' ? '가계부 만들기' : '가계부 수정'}
      submitLabel={mode === 'create' ? '만들기' : '저장'}
      submitting={saving}
      dirty={dirty}
    >
      <TextField
        label="이름"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="예: 우리집 가계부"
        error={errors.name}
        autoComplete="off"
        enterKeyHint="done"
        autoFocus={mode === 'create'}
      />
      {descriptionOpen ? (
        <TextArea
          label="설명"
          optional
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="가계부를 한 줄로 소개해 보세요"
          error={errors.description}
        />
      ) : (
        <button
          type="button"
          onClick={() => setDescriptionOpen(true)}
          aria-expanded={false}
          className="inline-flex h-11 items-center gap-1 text-body-d font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          설명 추가
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </FormSheet>
  )
}
