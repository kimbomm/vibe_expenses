import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@vibe/ui-desktop/button'
import { ChoiceChip } from '@vibe/ui-desktop/choice-chip'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { Drawer } from '@vibe/ui-desktop/drawer'
import { Input } from '@vibe/ui-desktop/input'
import { Label } from '@vibe/ui-desktop/label'
import { SegmentedControl } from '@vibe/ui-desktop/segmented-control'
import { Select } from '@vibe/ui-desktop/select'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { showToast } from '@vibe/ui-desktop/toast'
import { ROUTES } from '@vibe/core/config/routes'
import { getCategoryColor } from '@vibe/core/lib/utils'
import { formatAmountDigits, parseAmountText } from '@vibe/core/lib/utils/amountInput'
import type { TransactionDraftErrors as DraftErrors } from '@vibe/core/lib/utils/transactionDraft'
import { MODIFIER_KEY_LABEL } from '../../../../shared/modifierKey'
import { useTransactionDrawerForm } from '../../model/useTransactionDrawerForm'
import type { TransactionDrawerRequest } from '../../model/transactionDrawerStore'

interface TransactionDrawerProps {
  request: TransactionDrawerRequest
  onClose: () => void
}

const FIELD_LABEL = 'text-label font-medium text-muted-foreground'
const TEXTAREA =
  'flex min-h-[72px] w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden sm:text-sm'

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="mt-1 text-body-d font-medium text-expense">
      {message}
    </p>
  ) : null
}

function SkeletonRow() {
  return <div className="h-9 animate-pulse rounded-md bg-secondary" />
}

/**
 * PC 거래 입력 드로어(추가·수정·복사 공용). `N`으로 열고 ⌘Enter 저장, Esc 닫기.
 * 작성 중에 닫으면 확인을 받고, 저장에 실패하면 입력값을 그대로 둔다
 */
export default function TransactionDrawer({ request, onClose }: TransactionDrawerProps) {
  const navigate = useNavigate()
  const ids = useId()
  const id = (name: string) => `${ids}-${name}`
  const form = useTransactionDrawerForm(request, onClose)
  const { draft, errors, status } = form

  const amountRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const category1Ref = useRef<HTMLSelectElement>(null)
  const category2Ref = useRef<HTMLSelectElement>(null)
  const descriptionRef = useRef<HTMLInputElement>(null)
  const [discard, setDiscard] = useState<{ after?: () => void } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const busy = form.saving || form.deleting

  // 저장 후 계속 입력·복사: 금액 칸으로 포커스
  const { focusAmountSignal } = form
  useEffect(() => {
    if (focusAmountSignal > 0) amountRef.current?.focus()
  }, [focusAmountSignal])

  const requestClose = (after?: () => void) => {
    if (busy) return
    if (form.dirty) {
      setDiscard({ after })
      return
    }
    onClose()
    after?.()
  }

  const focusFirstError = (found: DraftErrors) => {
    if (found.amount) amountRef.current?.focus()
    else if (found.date) dateRef.current?.focus()
    else if (found.category) {
      ;(draft.category1 ? category2Ref : category1Ref).current?.focus()
    } else if (found.description) descriptionRef.current?.focus()
  }

  const save = async (keepOpen: boolean) => {
    try {
      const result = await form.submit(keepOpen)
      if (result.status === 'invalid') focusFirstError(result.errors)
      else if (result.status === 'saved' && keepOpen && form.mode === 'create') {
        showToast('거래를 저장했어요. 이어서 입력하세요')
      }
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
      // 확인 창이 위에 떠 있으면 드로어 저장은 막는다
      if (document.querySelectorAll('[aria-modal="true"]').length > 1) return
      event.preventDefault()
      void saveRef.current(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const confirmRemove = async () => {
    try {
      await form.remove()
    } catch {
      setConfirmDelete(false)
      showToast('삭제하지 못했어요. 다시 시도해 주세요', { tone: 'error' })
    }
  }

  const goToCategories = () => {
    requestClose(() => navigate(ROUTES.categories({ ledgerId: request.ledgerId })))
  }

  const isEdit = form.mode === 'edit'
  const isExpense = draft.type === 'expense'
  const ready = status === 'ready'

  const footer = (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          className="mr-auto text-expense hover:text-expense"
          onClick={() => setConfirmDelete(true)}
          disabled={busy}
        >
          삭제
        </Button>
      ) : (
        <Button variant="ghost" className="mr-auto" onClick={() => requestClose()} disabled={busy}>
          취소
        </Button>
      )}
      {isEdit ? (
        <Button variant="outline" onClick={form.copyAsNew} disabled={busy}>
          복사해서 새로 입력
        </Button>
      ) : (
        <Button variant="outline" onClick={() => void save(true)} disabled={busy || !ready}>
          저장 후 계속 입력
        </Button>
      )}
      <Button onClick={() => void save(false)} disabled={busy || !ready}>
        {form.saving ? '저장 중...' : '저장'}
        {form.saving ? null : (
          <Kbd className="border-primary-foreground/40 bg-transparent text-primary-foreground">
            {MODIFIER_KEY_LABEL}↵
          </Kbd>
        )}
      </Button>
    </>
  )

  return (
    <>
      <Drawer
        open
        onOpenChange={(open) => {
          if (!open) requestClose()
        }}
        title={isEdit ? '거래 수정' : '거래 추가'}
        dismissible={!busy}
        footer={footer}
      >
        <form
          className="flex flex-col gap-4"
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault()
            void save(false)
          }}
        >
          {/* Enter로 저장되게 하는 숨은 제출 버튼(보이는 버튼은 드로어 하단에 있다) */}
          <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
          <SegmentedControl
            aria-label="종류"
            value={draft.type}
            onChange={form.setType}
            disabled={busy}
            options={[
              { value: 'expense', label: '지출' },
              { value: 'income', label: '수입' },
            ]}
          />

          <div>
            <Label htmlFor={id('amount')} className={FIELD_LABEL}>
              금액
            </Label>
            <div className="relative mt-1.5">
              <Input
                id={id('amount')}
                ref={amountRef}
                data-autofocus=""
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={draft.amount > 0 ? formatAmountDigits(draft.amount) : ''}
                onChange={(event) => {
                  form.update({ amount: parseAmountText(event.target.value) })
                  form.clearError('amount')
                }}
                aria-invalid={!!errors.amount}
                aria-describedby={errors.amount ? id('amount-error') : undefined}
                className="h-12 pr-9 text-right text-2xl font-bold tabular-nums sm:text-2xl"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-base font-bold"
              >
                원
              </span>
            </div>
            <FieldError id={id('amount-error')} message={errors.amount} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={isExpense ? undefined : 'col-span-2'}>
              <Label htmlFor={id('date')} className={FIELD_LABEL}>
                날짜
              </Label>
              <Input
                id={id('date')}
                ref={dateRef}
                type="date"
                value={draft.date}
                onChange={(event) => {
                  form.update({ date: event.target.value })
                  form.clearError('date')
                }}
                aria-invalid={!!errors.date}
                aria-describedby={errors.date ? id('date-error') : undefined}
                className="mt-1.5"
              />
              <FieldError id={id('date-error')} message={errors.date} />
            </div>
            {isExpense ? (
              <div>
                <Label htmlFor={id('payment1')} className={FIELD_LABEL}>
                  결제수단
                </Label>
                {ready ? (
                  <Select
                    id={id('payment1')}
                    value={draft.paymentMethod1}
                    onChange={(event) => form.setPayment1(event.target.value)}
                    className="mt-1.5"
                  >
                    <option value="">선택 안 함</option>
                    {form.payment1Options.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="mt-1.5">
                    <SkeletonRow />
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {isExpense && ready && form.payment2Options.length > 0 ? (
            <div>
              <Label htmlFor={id('payment2')} className={FIELD_LABEL}>
                세부 결제수단
              </Label>
              <Select
                id={id('payment2')}
                value={draft.paymentMethod2}
                onChange={(event) => form.update({ paymentMethod2: event.target.value })}
                className="mt-1.5"
              >
                <option value="">선택 안 함</option>
                {form.payment2Options.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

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
                    대분류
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
                    소분류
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

              {ready && form.category1Options.length === 0 ? (
                <p className="-mt-2 text-label text-muted-foreground">
                  이 종류에 카테고리가 없어요.{' '}
                  <button
                    type="button"
                    onClick={goToCategories}
                    className="font-medium text-primary-ink underline-offset-4 hover:underline"
                  >
                    카테고리 관리로
                  </button>
                </p>
              ) : null}
              {ready &&
              draft.category1 &&
              form.category2Options.length === 0 &&
              form.category1Options.length > 0 ? (
                <p className="-mt-2 text-label text-muted-foreground">
                  &lsquo;{draft.category1}&rsquo;에 소분류가 없어요.{' '}
                  <button
                    type="button"
                    onClick={goToCategories}
                    className="font-medium text-primary-ink underline-offset-4 hover:underline"
                  >
                    카테고리 관리로
                  </button>
                </p>
              ) : null}

              {!ready ? (
                <div className="-mt-2 flex items-center gap-2" aria-hidden="true">
                  <div className="h-8 w-24 animate-pulse rounded-full bg-secondary" />
                  <div className="h-8 w-20 animate-pulse rounded-full bg-secondary" />
                  <div className="h-8 w-24 animate-pulse rounded-full bg-secondary" />
                </div>
              ) : form.recentCategories.length > 0 ? (
                <div className="-mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-label text-muted-foreground">최근</span>
                  {form.recentCategories.map((choice) => (
                    <ChoiceChip
                      key={`${choice.category1}|${choice.category2}`}
                      dotColor={getCategoryColor(choice.category1).cssVar}
                      selected={
                        draft.category1 === choice.category1 && draft.category2 === choice.category2
                      }
                      onClick={() => {
                        form.update({
                          category1: choice.category1,
                          category2: choice.category2,
                        })
                        form.clearError('category')
                      }}
                    >
                      {choice.category1} · {choice.category2}
                    </ChoiceChip>
                  ))}
                </div>
              ) : null}
            </>
          )}

          <div>
            <Label htmlFor={id('description')} className={FIELD_LABEL}>
              내역
            </Label>
            <Input
              id={id('description')}
              ref={descriptionRef}
              value={draft.description}
              onChange={(event) => {
                form.update({ description: event.target.value })
                form.clearError('description')
              }}
              onFocus={(event) => {
                if (form.descriptionHint) event.currentTarget.select()
              }}
              placeholder={isExpense ? '예: 점심 김치찌개' : '예: 12월 월급'}
              autoComplete="off"
              aria-invalid={!!errors.description}
              aria-describedby={
                errors.description
                  ? id('description-error')
                  : form.descriptionHint
                    ? id('description-hint')
                    : undefined
              }
              className="mt-1.5"
            />
            <FieldError id={id('description-error')} message={errors.description} />
            {!errors.description && form.descriptionHint ? (
              <p id={id('description-hint')} className="mt-1 text-caption text-muted-foreground">
                {form.descriptionHint}
              </p>
            ) : null}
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
      </Drawer>

      <ConfirmDialog
        open={discard !== null}
        onOpenChange={(open) => {
          if (!open) setDiscard(null)
        }}
        title="작성 중인 내용을 버릴까요?"
        description="저장하지 않은 내용은 사라져요."
        confirmLabel="버리기"
        cancelLabel="계속 작성"
        destructive
        onConfirm={() => {
          const after = discard?.after
          setDiscard(null)
          onClose()
          after?.()
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="이 거래를 삭제할까요?"
        description="삭제하면 되돌릴 수 없어요."
        confirmLabel="삭제"
        destructive
        loading={form.deleting}
        onConfirm={() => void confirmRemove()}
      />
    </>
  )
}
