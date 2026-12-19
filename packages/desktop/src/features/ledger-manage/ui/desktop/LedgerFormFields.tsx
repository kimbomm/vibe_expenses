import type {
  LedgerFormErrors,
  LedgerFormValues,
} from '@vibe/core/features/ledger-manage/lib/ledgerInput'
import {
  LEDGER_DESCRIPTION_MAX_LENGTH,
  LEDGER_NAME_MAX_LENGTH,
} from '@vibe/core/features/ledger-manage/lib/ledgerInput'
import { Input } from '@vibe/ui-desktop/input'
import { Label } from '@vibe/ui-desktop/label'
import { FieldError } from '../../../../shared/FieldError'

interface LedgerFormFieldsProps {
  idPrefix: string
  values: LedgerFormValues
  errors: LedgerFormErrors
  disabled?: boolean
  onChange: (values: LedgerFormValues) => void
}

/** 가계부 이름(필수)·설명(선택). 통화 입력은 없다(KRW 고정). 만들기 다이얼로그와 수정 드로어가 같이 쓴다 */
export function LedgerFormFields({
  idPrefix,
  values,
  errors,
  disabled,
  onChange,
}: LedgerFormFieldsProps) {
  const nameId = `${idPrefix}-name`
  const descId = `${idPrefix}-desc`
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor={nameId} className="mb-1.5 block">
          이름
        </Label>
        <Input
          id={nameId}
          value={values.name}
          // 50자 초과 입력을 막지 않고 검사 문구로 안내하려고 입력 한도를 여유 있게 둔다(저장은 50자까지)
          maxLength={LEDGER_NAME_MAX_LENGTH + 20}
          placeholder="예: 우리 집 가계부"
          disabled={disabled}
          aria-required="true"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
          data-autofocus=""
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
        <FieldError id={`${nameId}-error`} message={errors.name} />
      </div>
      <div>
        <Label htmlFor={descId} className="mb-1.5 block">
          설명 <span className="font-normal text-muted-foreground">(선택)</span>
        </Label>
        <textarea
          id={descId}
          value={values.description ?? ''}
          rows={3}
          disabled={disabled}
          placeholder="가계부를 설명하는 메모"
          aria-invalid={!!errors.description}
          aria-describedby={errors.description ? `${descId}-error` : undefined}
          onChange={(e) => onChange({ ...values, description: e.target.value })}
          className="flex w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
        />
        <FieldError id={`${descId}-error`} message={errors.description} />
        <p className="mt-1 text-caption text-muted-foreground">
          {(values.description ?? '').length}/{LEDGER_DESCRIPTION_MAX_LENGTH}
        </p>
      </div>
    </div>
  )
}
