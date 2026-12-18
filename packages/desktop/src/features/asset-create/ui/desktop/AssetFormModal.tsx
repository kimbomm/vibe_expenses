import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@vibe/ui-desktop/button'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { Input } from '@vibe/ui-desktop/input'
import { Label } from '@vibe/ui-desktop/label'
import { Modal } from '@vibe/ui-desktop/modal'
import { Select } from '@vibe/ui-desktop/select'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { formatAmountDigits, parseAmountText } from '@vibe/core/lib/utils/amountInput'
import { MODIFIER_KEY_LABEL } from '../../../../shared/modifierKey'
import {
  LIABILITY_BALANCE_HINT,
  assetBalanceLabel,
  type AssetDraftErrors,
} from '@vibe/core/features/asset-create/lib/assetDraft'
import { useAssetFormModal } from '../../model/useAssetFormModal'
import type { AssetFormRequest } from '../../model/assetFormStore'

interface AssetFormModalProps {
  request: AssetFormRequest
  onClose: () => void
}

const FIELD_LABEL = 'text-label font-medium text-muted-foreground'
const TEXTAREA =
  'flex min-h-[72px] w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden sm:text-sm'

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="mt-1 text-caption font-medium text-expense">
      {message}
    </p>
  ) : null
}

function SkeletonRow() {
  return <div className="h-9 animate-pulse rounded-md bg-secondary" />
}

/**
 * PC 자산 추가·수정 모달(PC2). 이름·종류·잔액만으로 저장되고 메모는 선택이다.
 * ⌘Enter 저장, Esc 닫기. 작성 중에 닫으면 확인을 받고, 저장에 실패하면 입력값을 그대로 둔다
 */
export default function AssetFormModal({ request, onClose }: AssetFormModalProps) {
  const navigate = useNavigate()
  const ids = useId()
  const id = (name: string) => `${ids}-${name}`
  const form = useAssetFormModal(request, onClose)
  const { draft, errors, status } = form

  const nameRef = useRef<HTMLInputElement>(null)
  const category1Ref = useRef<HTMLSelectElement>(null)
  const category2Ref = useRef<HTMLSelectElement>(null)
  const balanceRef = useRef<HTMLInputElement>(null)
  const [discard, setDiscard] = useState(false)
  const discardRef = useRef(false)
  useEffect(() => {
    discardRef.current = discard
  })

  const requestClose = () => {
    if (form.saving) return
    if (form.dirty) {
      setDiscard(true)
      return
    }
    onClose()
  }

  const focusFirstError = (found: AssetDraftErrors) => {
    if (found.name) nameRef.current?.focus()
    else if (found.category) (draft.category1 ? category2Ref : category1Ref).current?.focus()
    else if (found.balance) balanceRef.current?.focus()
  }

  const save = async () => {
    try {
      const result = await form.submit()
      if (result.status === 'invalid') focusFirstError(result.errors)
    } catch {
      showToast('저장하지 못했어요. 입력한 내용은 그대로예요. 다시 시도해 주세요', {
        tone: 'error',
      })
    }
  }
  // ⌘Enter 리스너가 항상 최신 save를 부르도록 ref에 둔다
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.isComposing) return
      // 버리기 확인 창이 위에 떠 있으면 모달 저장은 막는다(768px 미만에는 상세 드로어도 떠 있어 DOM 개수로는 알 수 없다)
      if (discardRef.current) return
      event.preventDefault()
      void saveRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const isEdit = form.mode === 'edit'
  const ready = status === 'ready'
  const balanceLabel = assetBalanceLabel(form.liability)
  const focusBalance = isEdit && request.focusBalance
  const balanceDescribedBy =
    [form.liability ? id('balance-hint') : '', errors.balance ? id('balance-error') : '']
      .filter(Boolean)
      .join(' ') || undefined

  if (form.missing) {
    return (
      <Modal
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        title="자산 수정"
        size="sm"
        footer={
          <Button
            data-autofocus=""
            onClick={() => {
              onClose()
              navigate(ROUTES.assets({ ledgerId: request.ledgerId }))
            }}
          >
            목록으로
          </Button>
        }
      >
        <p className="text-sm">이 자산이 삭제됐어요</p>
        <p className="mt-1 text-sm text-muted-foreground">
          수정하는 동안 다른 멤버가 지웠어요. 입력한 내용은 저장되지 않았어요.
        </p>
      </Modal>
    )
  }

  return (
    <>
      <Modal
        open
        onOpenChange={(open) => {
          if (!open) requestClose()
        }}
        title={isEdit ? '자산 수정' : '자산 추가'}
        dismissible={!form.saving}
        footer={
          <>
            <Button variant="outline" onClick={requestClose} disabled={form.saving}>
              취소
            </Button>
            <Button onClick={() => void save()} disabled={form.saving || !ready}>
              {form.saving ? '저장 중...' : '저장'}
              {form.saving ? null : (
                <Kbd className="border-primary-foreground/40 bg-transparent text-primary-foreground">
                  {MODIFIER_KEY_LABEL}↵
                </Kbd>
              )}
            </Button>
          </>
        }
      >
        <form
          className="flex flex-col gap-4"
          aria-busy={form.saving}
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          {/* Enter로 저장되게 하는 숨은 제출 버튼(보이는 버튼은 모달 하단에 있다) */}
          <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />

          <div>
            <Label htmlFor={id('name')} className={FIELD_LABEL}>
              이름
            </Label>
            <Input
              id={id('name')}
              ref={nameRef}
              data-autofocus={focusBalance ? undefined : ''}
              value={draft.name}
              onChange={(event) => {
                form.update({ name: event.target.value })
                form.clearError('name')
              }}
              placeholder="예: 신한 입출금"
              autoComplete="off"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? id('name-error') : undefined}
              className="mt-1.5"
            />
            <FieldError id={id('name-error')} message={errors.name} />
          </div>

          {status === 'error' ? (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border bg-secondary/50 p-3 text-body-d"
            >
              <span className="min-w-0 flex-1 font-medium">카테고리를 불러오지 못했어요</span>
              <Button variant="outline" size="sm" onClick={form.retryCategories}>
                다시 시도
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3" aria-busy={!ready}>
                <div>
                  <Label htmlFor={id('category1')} className={FIELD_LABEL}>
                    종류
                  </Label>
                  <div className="mt-1.5">
                    {ready ? (
                      <Select
                        id={id('category1')}
                        ref={category1Ref}
                        value={draft.category1}
                        onChange={(event) => {
                          form.setCategory1(event.target.value)
                          form.clearError('category')
                        }}
                        aria-invalid={!!errors.category && !draft.category1}
                        aria-describedby={errors.category ? id('category-error') : undefined}
                      >
                        <option value="">선택하세요</option>
                        {form.category1Options.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <SkeletonRow />
                    )}
                  </div>
                </div>
                <div>
                  <Label htmlFor={id('category2')} className={FIELD_LABEL}>
                    세부 종류
                  </Label>
                  <div className="mt-1.5">
                    {ready ? (
                      <Select
                        id={id('category2')}
                        ref={category2Ref}
                        value={draft.category2}
                        onChange={(event) => {
                          form.update({ category2: event.target.value })
                          form.clearError('category')
                        }}
                        disabled={!draft.category1}
                        aria-invalid={!!errors.category && !!draft.category1}
                        aria-describedby={errors.category ? id('category-error') : undefined}
                      >
                        <option value="">선택하세요</option>
                        {form.category2Options.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <SkeletonRow />
                    )}
                  </div>
                </div>
              </div>
              <FieldError id={id('category-error')} message={errors.category} />
            </>
          )}

          <div>
            <Label htmlFor={id('balance')} className={FIELD_LABEL}>
              {balanceLabel}
            </Label>
            <div className="relative mt-1.5">
              <Input
                id={id('balance')}
                ref={balanceRef}
                data-autofocus={focusBalance ? '' : undefined}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={draft.balance > 0 ? formatAmountDigits(draft.balance) : ''}
                onChange={(event) => {
                  form.update({ balance: parseAmountText(event.target.value) })
                  form.clearError('balance')
                }}
                aria-invalid={!!errors.balance}
                aria-describedby={balanceDescribedBy}
                className="h-12 pr-9 text-right text-2xl font-bold tabular-nums sm:text-2xl"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-base font-bold"
              >
                원
              </span>
            </div>
            {form.liability ? (
              <p id={id('balance-hint')} className="mt-1 text-caption text-muted-foreground">
                {LIABILITY_BALANCE_HINT}
              </p>
            ) : null}
            <FieldError id={id('balance-error')} message={errors.balance} />
          </div>

          <div>
            <Label htmlFor={id('memo')} className={FIELD_LABEL}>
              메모 (선택)
            </Label>
            <textarea
              id={id('memo')}
              value={draft.memo}
              onChange={(event) => form.update({ memo: event.target.value })}
              placeholder="메모"
              className={`${TEXTAREA} mt-1.5`}
            />
          </div>

          {form.recordMeta ? (
            <p className="border-t pt-3 text-caption text-muted-foreground">{form.recordMeta}</p>
          ) : null}
        </form>
      </Modal>

      <ConfirmDialog
        open={discard}
        onOpenChange={setDiscard}
        title="작성 중인 내용을 버릴까요?"
        description="저장하지 않은 내용은 사라져요."
        confirmLabel="버리기"
        cancelLabel="계속 작성"
        destructive
        onConfirm={() => {
          setDiscard(false)
          onClose()
        }}
      />
    </>
  )
}
