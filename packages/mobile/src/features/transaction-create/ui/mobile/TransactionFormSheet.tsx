import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, isSameDay } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { AmountKeypad } from '@vibe/ui-mobile/AmountKeypad'
import { Button } from '@vibe/ui-mobile/Button'
import { ChoiceChip } from '@vibe/ui-mobile/ChoiceChip'
import { FormSheet } from '@vibe/ui-mobile/FormSheet'
import { RecordMeta } from '@vibe/ui-mobile/RecordMeta'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { TextArea } from '@vibe/ui-mobile/TextArea'
import { TextField } from '@vibe/ui-mobile/TextField'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { useRecentChoices } from '@vibe/core/hooks/useRecentChoices'
import { cn } from '@vibe/core/lib/utils'
import {
  MAX_TRANSACTION_AMOUNT,
  applyAmountKey,
  formatAmountDigits,
  type AmountKey,
} from '@vibe/core/lib/utils/amountInput'
import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import {
  createEmptyDraft,
  decodeRecentCategory,
  draftFromTransaction,
  draftToTransactionInput,
  encodeRecentCategory,
  fromDateKey,
  hasDraftErrors,
  hasEmptyDescription,
  isDraftDirty,
  PREFILLED_DESCRIPTION_HINT,
  retargetPrefilledDescription,
  validateDraft,
  type TransactionDraft,
  type TransactionDraftErrors,
} from '@vibe/core/lib/utils/transactionDraft'
import type { CategoryMap } from '@vibe/core/types'
import type { TransactionSheetRequest } from '../../model/useTransactionSheet'
import { CategoryPickerSheet } from '../../../../shared/CategoryPickerSheet'

const TYPE_OPTIONS = [
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
] as const

const RECENT_CATEGORY_CHIPS = 3
const COLLAPSED_PAYMENT_CHIPS = 3
const EMPTY_MAP: CategoryMap = {}

interface TransactionFormSheetProps {
  request: TransactionSheetRequest
  onClose: () => void
}

/**
 * 거래 입력·수정 바텀시트. 금액 → 카테고리 → 저장 3단계가 기본이고
 * 날짜(오늘)·결제수단(마지막 사용값)은 미리 채워져 있고 내역은 필수, 메모는 선택이다.
 * 저장은 기존 store(암호화 포함)로만 하고, 실패하면 시트를 닫지 않고 입력값을 유지한다.
 */
export function TransactionFormSheet({ request, onClose }: TransactionFormSheetProps) {
  const { ledgerId } = request
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const addTransaction = useTransactionStore((state) => state.addTransaction)
  const updateTransaction = useTransactionStore((state) => state.updateTransaction)
  const nameOf = useLedgerMemberName(ledgerId)

  // 카테고리: 캐시가 살아 있으면(10분) 읽지 않는다. 로딩 중에도 시트는 열리고 저장만 막는다
  const ledgerCategories = useCategoryStore((state) => state.categories[ledgerId])
  const categoriesLoading = useCategoryStore((state) => !!state.loading[ledgerId])
  const categoriesError = useCategoryStore((state) => state.error)
  const fetchCategories = useCategoryStore((state) => state.fetchCategories)
  useEffect(() => {
    void fetchCategories(ledgerId)
  }, [ledgerId, fetchCategories])
  const categoriesLoaded = !!ledgerCategories
  const categoriesFailed = !categoriesLoaded && !categoriesLoading && !!categoriesError

  const { recent: recentCategoryNames, push: pushRecentCategory } = useRecentChoices(
    ledgerId,
    'category'
  )
  const { recent: recentPayments, push: pushRecentPayment } = useRecentChoices(ledgerId, 'payment')

  // 처음 값: 수정은 그 거래, 복사는 그 거래의 값(새 거래), 추가는 오늘(또는 지정일)
  const [initial, setInitial] = useState<TransactionDraft>(() =>
    request.kind === 'create'
      ? createEmptyDraft({ date: request.date })
      : // 복사는 "같은 지출을 또 했을 때" 쓰므로 날짜만 오늘로 바꾼다(나머지 값은 그대로)
        draftFromTransaction(request.transaction, request.kind === 'copy' ? new Date() : undefined)
  )
  const [draft, setDraft] = useState<TransactionDraft>(initial)
  // 내역이 빈 기존 거래를 열면 소분류 이름이 미리 채워진다. 그 값 그대로일 때만 안내를 보인다
  const [prefilledDescription, setPrefilledDescription] = useState<string | null>(() =>
    request.kind !== 'create' && hasEmptyDescription(request.transaction)
      ? request.transaction.category2
      : null
  )
  const [mode, setMode] = useState<'create' | 'edit'>(request.kind === 'edit' ? 'edit' : 'create')
  // 수정 중인 거래 id. 다른 달로 옮겨 저장하면 새 ID로 바뀐다(제목이 "거래 추가"로 깜박이지 않도록 값을 시트가 직접 들고 있다)
  const [editingId, setEditingId] = useState<string | null>(
    request.kind === 'edit' ? request.transaction.id : null
  )
  const editingTransaction = request.kind === 'edit' ? request.transaction : null
  // 새 거래에서 결제수단을 직접 고르기 전에는 마지막에 쓴 결제수단을 미리 채워 둔다
  const [paymentTouched, setPaymentTouched] = useState(request.kind !== 'create')
  const [keypadOpen, setKeypadOpen] = useState(true)
  const [moreOpen, setMoreOpen] = useState(initial.memo !== '' || initial.paymentMethod2 !== '')
  const [paymentsExpanded, setPaymentsExpanded] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const descriptionRef = useRef<HTMLInputElement>(null)
  // 저장을 눌러 오류가 생길 때마다 올라가, 첫 오류 칸이 보이게 스크롤하는 신호
  const [errorSignal, setErrorSignal] = useState(0)

  const expenseMap = ledgerCategories?.expense ?? EMPTY_MAP
  const incomeMap = ledgerCategories?.income ?? EMPTY_MAP
  const paymentMap = ledgerCategories?.payment ?? EMPTY_MAP
  const typeMap = draft.type === 'income' ? incomeMap : expenseMap
  const category1List = useMemo(() => Object.keys(typeMap), [typeMap])
  const getCategory2List = useCallback((c1: string) => typeMap[c1] ?? [], [typeMap])

  const defaultPayment = useMemo(() => {
    const last = recentPayments[0]
    return last && paymentMap[last] ? last : ''
  }, [recentPayments, paymentMap])
  const usesDefaultPayment = mode === 'create' && !paymentTouched
  // 화면에 보이는 값(결제수단 기본값을 반영한 초안)
  const current: TransactionDraft = usesDefaultPayment
    ? { ...draft, paymentMethod1: defaultPayment }
    : draft
  const baseline: TransactionDraft =
    request.kind === 'create' && mode === 'create'
      ? { ...initial, paymentMethod1: defaultPayment }
      : initial
  const dirty = isDraftDirty(baseline, current)

  const errors: TransactionDraftErrors = submitted ? validateDraft(current) : {}
  const isExpense = current.type === 'expense'

  const update = (patch: Partial<TransactionDraft>) => {
    let next = patch
    if (patch.category2 !== undefined || patch.description !== undefined) {
      // 미리 채운 내역은 손대지 않았다면 새 소분류 이름을 따라가고, 직접 고치면 건드리지 않는다
      const editing = patch.description !== undefined
      const result = retargetPrefilledDescription(
        editing ? patch.description! : current.description,
        prefilledDescription,
        editing ? '' : (patch.category2 ?? '')
      )
      next = { ...patch, description: result.description }
      if (result.prefilled !== prefilledDescription) setPrefilledDescription(result.prefilled)
    }
    setDraft((prev) => ({ ...prev, ...next }))
    setSaveError(null)
  }

  const handleKey = (key: AmountKey) => update({ amount: applyAmountKey(draft.amount, key) })

  const handleTypeChange = (type: TransactionDraft['type']) => {
    if (type === draft.type) return
    // 종류마다 카테고리 목록이 달라 고른 카테고리는 비운다
    update({ type, category1: '', category2: '' })
  }

  const handleSelectPayment = (name: string) => {
    setPaymentTouched(true)
    // 같은 칩을 다시 누르면 선택 해제. 대분류가 바뀌면 세부는 비운다
    const next = current.paymentMethod1 === name ? '' : name
    update({ paymentMethod1: next, paymentMethod2: '' })
  }

  const handleSelectCategory = (category1: string, category2: string) => {
    update({ category1, category2 })
    setPickerOpen(false)
    // 카테고리를 고르면 키패드를 접고 내역 칸으로 이어 간다. iOS는 사용자 동작 안에서 동기로
    // focus()를 불러야 키보드가 뜨므로 effect·타이머를 거치지 않는다(실패해도 키패드는 접힌다)
    setKeypadOpen(false)
    if (current.description.trim() === '') descriptionRef.current?.focus({ preventScroll: true })
  }

  const goManageCategories = () => {
    onClose()
    navigate(ROUTES.categories({ ledgerId }))
  }

  const handleCopy = () => {
    if (!editingTransaction) return
    // 같은 시트 안에서 새 거래 입력으로 전환(값 복사, 제목·버튼이 추가 모드로 바뀐다)
    const copied = draftFromTransaction(editingTransaction, new Date())
    setMode('create')
    setEditingId(null)
    setInitial(copied)
    setDraft(copied)
    setPaymentTouched(true)
    setSubmitted(false)
    setSaveError(null)
  }

  const handleSubmit = async () => {
    setSubmitted(true)
    const found = validateDraft(current)
    if (hasDraftErrors(found)) {
      // 내역만 비었다면 키패드를 접고 그 칸으로 이동해 바로 쓸 수 있게 한다
      if (found.description && !found.amount && !found.category && !found.date) {
        descriptionRef.current?.focus()
      }
      setErrorSignal((n) => n + 1)
      return
    }
    if (!user) return
    setSaving(true)
    setSaveError(null)
    try {
      const input = draftToTransactionInput(ledgerId, current)
      if (mode === 'edit' && editingId) {
        const newId = await updateTransaction(ledgerId, editingId, input, user.uid)
        setEditingId(newId)
      } else {
        await addTransaction(input, user.uid)
      }
      // 최근 칩은 이름만 저장한다(금액·내역·메모는 저장하지 않는다)
      pushRecentCategory(encodeRecentCategory(current.category1, current.category2))
      if (isExpense && current.paymentMethod1) pushRecentPayment(current.paymentMethod1)
      showToast('거래를 저장했어요')
      request.onSaved?.(input.date)
      onClose()
    } catch {
      // 입력값은 그대로 두고 시트 안에서 알린다
      setSaveError('저장하지 못했어요. 입력한 내용은 그대로 있어요. 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  // 오류가 나면 첫 오류 칸(금액 → 카테고리 → 내역 순)이 화면에 보이게 한다
  useEffect(() => {
    if (errorSignal === 0) return
    const frame = requestAnimationFrame(() => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      document
        .querySelector('[data-field-error]')
        ?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [errorSignal])

  // 최근 카테고리 칩: 이 종류에 지금도 있는 조합만, 최대 3개
  const recentCategories = useMemo(
    () =>
      recentCategoryNames
        .map(decodeRecentCategory)
        .filter(
          (pair): pair is { category1: string; category2: string } =>
            pair !== null && (typeMap[pair.category1]?.includes(pair.category2) ?? false)
        )
        .slice(0, RECENT_CATEGORY_CHIPS),
    [recentCategoryNames, typeMap]
  )

  // 결제수단 칩: 최근 쓴 것 먼저, 접힌 상태에서는 앞 3개(+ 선택된 것)
  const paymentNames = useMemo(() => {
    const all = Object.keys(paymentMap)
    const recents = recentPayments.filter((name) => all.includes(name))
    return [...recents, ...all.filter((name) => !recents.includes(name))]
  }, [paymentMap, recentPayments])
  const visiblePayments = useMemo(() => {
    if (paymentsExpanded) return paymentNames
    const head = paymentNames.slice(0, COLLAPSED_PAYMENT_CHIPS)
    if (current.paymentMethod1 && !head.includes(current.paymentMethod1)) {
      head.push(current.paymentMethod1)
    }
    return head
  }, [paymentNames, paymentsExpanded, current.paymentMethod1])
  const payment2List = current.paymentMethod1 ? (paymentMap[current.paymentMethod1] ?? []) : []

  const date = fromDateKey(current.date)
  const today = new Date()
  const dateLabel = date
    ? `${isSameDay(date, today) ? '오늘 · ' : ''}${format(date, date.getFullYear() === today.getFullYear() ? 'M월 d일' : 'yyyy년 M월 d일')}`
    : '날짜 선택'

  const selectedCategoryLabel =
    current.category1 && current.category2 ? `${current.category1} · ${current.category2}` : ''
  const atMaxAmount = current.amount >= MAX_TRANSACTION_AMOUNT

  return (
    <>
      <FormSheet
        open
        onClose={onClose}
        onSubmit={handleSubmit}
        title={mode === 'edit' ? '거래 수정' : '거래 추가'}
        submitLabel="저장"
        submitting={saving}
        // 카테고리를 아직 못 받았으면 저장만 막는다(금액은 계속 입력할 수 있다)
        submitDisabled={!categoriesLoaded}
        dirty={dirty}
        aboveSubmit={keypadOpen ? <AmountKeypad onKey={handleKey} /> : null}
        secondaryAction={
          mode === 'edit' ? (
            <Button variant="outline" onClick={handleCopy} disabled={saving}>
              복사해서 새로 입력
            </Button>
          ) : undefined
        }
      >
        {saveError ? (
          <p role="alert" className="rounded-xl bg-secondary px-4 py-3 text-body-d text-expense">
            {saveError}
          </p>
        ) : null}

        <SegmentedControl
          label="종류"
          options={TYPE_OPTIONS.map((o) => ({ ...o }))}
          value={current.type}
          onChange={handleTypeChange}
        />

        {/* 낮은 화면에서 키패드가 열려 본문이 짧아져도 금액은 항상 보이도록 위에 붙여 둔다 */}
        <div className="sticky -top-2 z-10 -mx-4 -mt-2 bg-background px-4 pt-2 pb-1">
          <button
            type="button"
            onClick={() => setKeypadOpen(true)}
            aria-label={`금액 입력, 현재 ${formatAmountDigits(current.amount)}원`}
            className={cn(
              'block w-full rounded-xl py-1 text-right focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              errors.amount && 'ring-1 ring-expense'
            )}
          >
            <span aria-live="polite" aria-atomic="true">
              <span
                className={cn(
                  'text-[40px] leading-[48px] font-bold tabular-nums',
                  current.amount === 0 && 'text-muted-foreground'
                )}
              >
                {formatAmountDigits(current.amount)}
              </span>
              <span className="ml-1 text-[24px] font-bold">원</span>
            </span>
          </button>
          {errors.amount ? (
            <p data-field-error="" className="mt-1 text-right text-body-d font-medium text-expense">
              {errors.amount}
            </p>
          ) : atMaxAmount ? (
            <p className="mt-1 text-right text-label text-muted-foreground">
              최대 {formatAmountDigits(MAX_TRANSACTION_AMOUNT)}원까지 입력할 수 있어요
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex gap-2 overflow-x-auto">
            <DateChip
              label={dateLabel}
              value={current.date}
              onChange={(value) => update({ date: value })}
            />
            <ChoiceChip
              selected={!!selectedCategoryLabel}
              dotColor={current.category1 ? getCategoryColor(current.category1).cssVar : undefined}
              onClick={() => setPickerOpen(true)}
              disabled={!categoriesLoaded}
              toggle={false}
              aria-haspopup="dialog"
            >
              {selectedCategoryLabel || '카테고리 선택'}
            </ChoiceChip>
          </div>
          {errors.category ? (
            <p data-field-error="" className="mt-1 text-body-d font-medium text-expense">
              {errors.category}
            </p>
          ) : null}
          {errors.date ? (
            <p data-field-error="" className="mt-1 text-body-d font-medium text-expense">
              {errors.date}
            </p>
          ) : null}
        </div>

        <CategoryRow
          hasRecent={recentCategories.length > 0}
          loading={!categoriesLoaded && !categoriesFailed}
          failed={categoriesFailed}
          onRetry={() => void fetchCategories(ledgerId, { force: true })}
          empty={categoriesLoaded && category1List.length === 0}
          onManage={goManageCategories}
        >
          {recentCategories.map((pair) => (
            <ChoiceChip
              key={`${pair.category1}/${pair.category2}`}
              selected={
                pair.category1 === current.category1 && pair.category2 === current.category2
              }
              dotColor={getCategoryColor(pair.category1).cssVar}
              onClick={() => handleSelectCategory(pair.category1, pair.category2)}
            >
              {pair.category2}
            </ChoiceChip>
          ))}
          <ChoiceChip toggle={false} onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
            전체 보기
          </ChoiceChip>
        </CategoryRow>

        {isExpense && !categoriesLoaded && !categoriesFailed ? (
          // 결제수단 줄 자리를 미리 잡아 로딩 전후로 시트 높이가 변하지 않게 한다
          <div aria-hidden="true" className="flex gap-2 pl-16">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-11 w-20 flex-none rounded-full bg-muted motion-safe:animate-pulse"
              />
            ))}
          </div>
        ) : null}

        {isExpense && categoriesLoaded && paymentNames.length > 0 ? (
          <div className="flex items-start gap-2">
            <span className="w-14 flex-none pt-3 text-label whitespace-nowrap text-muted-foreground">
              결제수단
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">
              {visiblePayments.map((name) => (
                <ChoiceChip
                  key={name}
                  selected={current.paymentMethod1 === name}
                  onClick={() => handleSelectPayment(name)}
                >
                  {name}
                </ChoiceChip>
              ))}
              {paymentNames.length > COLLAPSED_PAYMENT_CHIPS ? (
                <ChoiceChip
                  toggle={false}
                  aria-expanded={paymentsExpanded}
                  aria-label={paymentsExpanded ? '결제수단 접기' : '결제수단 더 보기'}
                  onClick={() => setPaymentsExpanded((v) => !v)}
                >
                  {paymentsExpanded ? '접기' : '+'}
                </ChoiceChip>
              ) : null}
            </div>
          </div>
        ) : null}

        <TextField
          label="내역"
          ref={descriptionRef}
          value={current.description}
          onChange={(event) => update({ description: event.target.value })}
          onFocus={(event) => {
            setKeypadOpen(false)
            if (prefilledDescription !== null && current.description === prefilledDescription) {
              event.currentTarget.select()
            }
          }}
          placeholder={isExpense ? '예: 점심 김치찌개' : '예: 12월 월급'}
          error={errors.description}
          hint={
            prefilledDescription !== null && current.description === prefilledDescription
              ? PREFILLED_DESCRIPTION_HINT
              : undefined
          }
          autoComplete="off"
          enterKeyHint="done"
        />

        <div>
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className="flex h-11 items-center text-body-d font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {moreOpen ? '더보기 접기' : '메모 · 세부 결제수단'}
          </button>
          {moreOpen ? (
            <div className="space-y-4 mt-2">
              {isExpense && payment2List.length > 0 ? (
                <div className="flex items-start gap-2">
                  <span className="w-10 flex-none pt-3 text-label text-muted-foreground">세부</span>
                  <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                    {payment2List.map((name) => (
                      <ChoiceChip
                        key={name}
                        selected={current.paymentMethod2 === name}
                        onClick={() =>
                          update({ paymentMethod2: current.paymentMethod2 === name ? '' : name })
                        }
                      >
                        {name}
                      </ChoiceChip>
                    ))}
                  </div>
                </div>
              ) : null}
              <TextArea
                label="메모"
                optional
                value={current.memo}
                onChange={(event) => update({ memo: event.target.value })}
                onFocus={() => setKeypadOpen(false)}
              />
            </div>
          ) : null}
        </div>

        {mode === 'edit' && editingTransaction ? (
          <RecordMeta
            createdBy={nameOf(editingTransaction.createdBy)}
            updatedBy={
              editingTransaction.updatedBy ? nameOf(editingTransaction.updatedBy) : undefined
            }
            createdAtLabel={format(editingTransaction.createdAt, 'M월 d일')}
          />
        ) : null}
      </FormSheet>

      {pickerOpen ? (
        <CategoryPickerSheet
          open
          onClose={() => setPickerOpen(false)}
          onSelect={handleSelectCategory}
          category1List={category1List}
          getCategory2List={getCategory2List}
          selectedCategory1={current.category1}
          selectedCategory2={current.category2}
          onManage={goManageCategories}
        />
      ) : null}
    </>
  )
}

interface CategoryRowProps {
  /** 최근 쓴 카테고리가 있을 때만 "최근" 이름표를 단다 */
  hasRecent: boolean
  loading: boolean
  failed: boolean
  empty: boolean
  onRetry: () => void
  onManage: () => void
  children: React.ReactNode
}

/** 최근 카테고리 한 줄. 로딩(스켈레톤)·오류(다시 시도)·빈 상태를 높이 변화 없이 보여 준다 */
function CategoryRow({
  hasRecent,
  loading,
  failed,
  empty,
  onRetry,
  onManage,
  children,
}: CategoryRowProps) {
  // 최근 쓴 카테고리가 없으면 "전체 보기"만 남는데, 위의 "카테고리 선택" 칩과 같은 동작이라 줄을 만들지 않는다
  if (!hasRecent && !loading && !failed && !empty) return null
  return (
    <div className="flex items-start gap-2">
      <span className="w-14 flex-none pt-3 text-label whitespace-nowrap text-muted-foreground">
        {hasRecent ? '최근' : ''}
      </span>
      <div className="min-w-0 flex-1">
        {loading ? (
          <div aria-hidden="true" className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-11 w-24 flex-none rounded-full bg-muted motion-safe:animate-pulse"
              />
            ))}
          </div>
        ) : failed ? (
          <div role="alert" className="flex min-h-11 items-center gap-2">
            <p className="min-w-0 flex-1 text-body-d font-medium">카테고리를 불러오지 못했어요</p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              다시 시도
            </Button>
          </div>
        ) : empty ? (
          <div className="flex min-h-11 items-center gap-2">
            <p className="min-w-0 flex-1 text-body-d text-muted-foreground">카테고리가 없어요</p>
            <Button variant="outline" size="sm" onClick={onManage}>
              카테고리 관리로
            </Button>
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto">{children}</div>
        )}
      </div>
    </div>
  )
}

interface DateChipProps {
  label: string
  value: string
  onChange: (value: string) => void
}

/** 날짜 칩. 누르면 기기의 날짜 선택(시트)이 열린다. 칩 전체가 입력 위에 덮여 터치 대상이 44px 이상 */
function DateChip({ label, value, onChange }: DateChipProps) {
  return (
    <label className="relative inline-flex h-11 flex-none cursor-pointer items-center gap-1.5 rounded-full border border-input bg-background px-3.5 text-body-d font-medium whitespace-nowrap focus-within:ring-2 focus-within:ring-ring">
      <CalendarDays className="h-4 w-4 flex-none" aria-hidden="true" />
      {label}
      <input
        type="date"
        aria-label="날짜"
        value={value}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value)
        }}
        onClick={(event) => {
          try {
            event.currentTarget.showPicker?.()
          } catch {
            // 일부 브라우저는 사용자 동작이 아니면 거부한다. 기본 동작에 맡긴다
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  )
}
