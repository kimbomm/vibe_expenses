import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@vibe/ui-desktop/button'
import { Drawer } from '@vibe/ui-desktop/drawer'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { showToast } from '@vibe/ui-desktop/toast'
import type {
  LedgerFormErrors,
  LedgerFormValues,
} from '@vibe/core/features/ledger-manage/lib/ledgerInput'
import type {
  LedgerListItem,
  UseLedgerManageResult,
} from '@vibe/core/features/ledger-manage/model/useLedgerManage'
import { formatDateString } from '@vibe/core/lib/utils/format'
import { MODIFIER_KEY_LABEL } from '../../../../shared/modifierKey'
import { RoleBadge } from '../../../../shared/RoleBadge'
import { LedgerFormFields } from './LedgerFormFields'

interface LedgerDrawerProps {
  item: LedgerListItem
  onClose: () => void
  validate: UseLedgerManageResult['validate']
  updateLedger: UseLedgerManageResult['updateLedger']
}

/**
 * PC1 오른쪽 드로어. owner는 이름·설명을 고치고(⌘Enter 저장), editor·viewer는 읽기 전용 정보만 본다.
 * 삭제는 가계부 삭제 정책(D5)이 정해지기 전이라 연결하지 않는다. 저장 실패 시 닫지 않고 입력을 유지한다.
 * 목록에서 열 때만 마운트해 열 때마다 입력이 새로 시작되고 닫으면 포커스가 열었던 행으로 돌아간다
 */
export function LedgerDrawer({ item, onClose, validate, updateLedger }: LedgerDrawerProps) {
  const [values, setValues] = useState<LedgerFormValues>({
    name: item.name,
    description: item.description ?? '',
  })
  const [errors, setErrors] = useState<LedgerFormErrors>({})
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (saving || !item.canManage) return
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    const result = await updateLedger(item.id, values)
    setSaving(false)
    if (result.ok) {
      showToast('가계부를 수정했어요')
      onClose()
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
    <Drawer
      open
      onOpenChange={(next) => !next && onClose()}
      title={item.canManage ? '가계부 수정' : '가계부 정보'}
      dismissible={!saving}
      footer={
        item.canManage ? (
          <>
            <Button variant="outline" onClick={onClose} disabled={saving}>
              취소
            </Button>
            <Button type="submit" form="ledger-edit-form" disabled={saving}>
              {saving ? '저장 중...' : '저장'}
              {saving ? null : (
                <Kbd className="border-white/40 bg-transparent text-primary-foreground">
                  {MODIFIER_KEY_LABEL}↵
                </Kbd>
              )}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
        )
      }
    >
      {item.canManage ? (
        <form id="ledger-edit-form" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
          <LedgerFormFields
            idPrefix="ledger-edit"
            values={values}
            errors={errors}
            disabled={saving}
            onChange={(next) => {
              setValues(next)
              if (errors.name || errors.description) setErrors({})
            }}
          />
        </form>
      ) : (
        <dl className="space-y-4 text-body-d">
          <div>
            <dt className="text-caption text-muted-foreground">이름</dt>
            <dd className="mt-0.5 font-medium break-words">{item.name}</dd>
          </div>
          <div>
            <dt className="text-caption text-muted-foreground">설명</dt>
            <dd className="mt-0.5 break-words whitespace-pre-wrap">
              {item.description || <span className="text-muted-foreground">설명이 없어요</span>}
            </dd>
          </div>
          <div>
            <dt className="text-caption text-muted-foreground">내 권한</dt>
            <dd className="mt-0.5">
              <RoleBadge role={item.myRole} />
            </dd>
          </div>
          <div>
            <dt className="text-caption text-muted-foreground">멤버</dt>
            <dd className="mt-0.5">{item.memberCount}명</dd>
          </div>
          <div>
            <dt className="text-caption text-muted-foreground">최근 수정</dt>
            <dd className="mt-0.5">{formatDateString(item.updatedAt, 'yyyy.MM.dd')}</dd>
          </div>
          <p className="rounded-lg bg-secondary px-3 py-2 text-label text-muted-foreground">
            이름과 설명은 가계부 소유자만 고칠 수 있어요.
          </p>
        </dl>
      )}
    </Drawer>
  )
}
