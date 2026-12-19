import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@vibe/ui-desktop/button'
import { Modal } from '@vibe/ui-desktop/modal'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import type {
  LedgerFormErrors,
  LedgerFormValues,
} from '@vibe/core/features/ledger-manage/lib/ledgerInput'
import type { UseLedgerManageResult } from '@vibe/core/features/ledger-manage/model/useLedgerManage'
import { showToast } from '@vibe/ui-desktop/toast'
import { MODIFIER_KEY_LABEL } from '../../../../shared/modifierKey'
import { LedgerFormFields } from './LedgerFormFields'

interface LedgerCreateDialogProps {
  open: boolean
  onClose: () => void
  validate: UseLedgerManageResult['validate']
  createLedger: UseLedgerManageResult['createLedger']
  /** 만들기에 성공하면 새 가계부 id로 불린다(화면이 홈으로 이동) */
  onCreated: (ledgerId: string) => void
}

/** PC2 가계부 만들기 다이얼로그. 이름 필수, 설명 선택. 실패하면 닫지 않고 입력을 유지한다 */
export function LedgerCreateDialog({
  open,
  onClose,
  validate,
  createLedger,
  onCreated,
}: LedgerCreateDialogProps) {
  if (!open) return null
  return (
    <Body onClose={onClose} validate={validate} createLedger={createLedger} onCreated={onCreated} />
  )
}

const EMPTY: LedgerFormValues = { name: '', description: '' }

function Body({
  onClose,
  validate,
  createLedger,
  onCreated,
}: Omit<LedgerCreateDialogProps, 'open'>) {
  const [values, setValues] = useState<LedgerFormValues>(EMPTY)
  const [errors, setErrors] = useState<LedgerFormErrors>({})
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (saving) return
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    const result = await createLedger(values)
    setSaving(false)
    if (result.ok) {
      showToast('가계부를 만들었어요')
      onCreated(result.ledgerId)
    } else {
      showToast(result.message, { tone: 'error' })
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.key === 'Enter' &&
      (event.metaKey || event.ctrlKey) &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <Modal
      open
      onOpenChange={(next) => !next && onClose()}
      title="가계부 만들기"
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button type="submit" form="ledger-create-form" disabled={saving}>
            {saving ? '만드는 중...' : '만들기'}
            {saving ? null : (
              <Kbd className="border-white/40 bg-transparent text-primary-foreground">
                {MODIFIER_KEY_LABEL}↵
              </Kbd>
            )}
          </Button>
        </>
      }
    >
      <form id="ledger-create-form" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
        <LedgerFormFields
          idPrefix="ledger-create"
          values={values}
          errors={errors}
          disabled={saving}
          onChange={(next) => {
            setValues(next)
            if (errors.name || errors.description) setErrors({})
          }}
        />
      </form>
    </Modal>
  )
}
