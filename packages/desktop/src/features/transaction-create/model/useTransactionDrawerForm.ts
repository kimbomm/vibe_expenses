import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useRecentChoices } from '@vibe/core/hooks/useRecentChoices'
import type { Transaction, TransactionType } from '@vibe/core/types'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import {
  createEmptyDraft,
  draftFromTransaction,
  encodeRecentCategory,
  hasEmptyDescription,
  isDraftDirty,
  nextEntryDraft,
  PREFILLED_DESCRIPTION_HINT,
  retargetPrefilledDescription,
  validateDraft,
  type TransactionDraft,
  type TransactionDraftErrors as DraftErrors,
} from '@vibe/core/lib/utils/transactionDraft'
import {
  buildRecordMeta,
  buildSavePayload,
  hasCategory,
  resolveLastPayment,
  resolveRecentCategories,
  toCopyDraft,
} from '../lib/transactionDraft'
import type { TransactionDrawerRequest } from './transactionDrawerStore'

export type CategoryStatus = 'loading' | 'error' | 'ready'

export type SubmitResult =
  | { status: 'invalid'; errors: DraftErrors }
  | { status: 'saved' }
  | { status: 'skipped' }

/** 현재 선택값이 목록에 없으면(삭제된 카테고리 등) 끝에 붙여 수정 화면에서 값이 사라지지 않게 한다 */
function withCurrent(options: string[], current: string): string[] {
  return current && !options.includes(current) ? [...options, current] : options
}

function initialDraftOf(request: TransactionDrawerRequest): TransactionDraft {
  if (request.transaction) return draftFromTransaction(request.transaction)
  if (request.template) return toCopyDraft(draftFromTransaction(request.template))
  return createEmptyDraft({ date: request.date ?? new Date() })
}

/**
 * 거래 입력 드로어의 상태와 동작. 화면(TransactionDrawer)은 이 훅이 돌려주는 값만 그린다.
 * Firestore는 직접 부르지 않고 거래·카테고리 스토어를 거친다(암호화는 스토어가 한다)
 */
export function useTransactionDrawerForm(request: TransactionDrawerRequest, onFinish: () => void) {
  const { ledgerId } = request
  const uid = useAuthStore((s) => s.user?.uid)
  const nameOf = useLedgerMemberName(ledgerId)
  const addTransaction = useTransactionStore((s) => s.addTransaction)
  const updateTransaction = useTransactionStore((s) => s.updateTransaction)
  const deleteTransaction = useTransactionStore((s) => s.deleteTransaction)

  // 카테고리: 불러오기는 캐시(10분)가 살아 있으면 읽지 않는다
  const categories = useCategoryStore((s) => s.categories[ledgerId])
  const categoriesLoading = useCategoryStore((s) => s.loading[ledgerId])
  const categoriesError = useCategoryStore((s) => s.error)
  const fetchCategories = useCategoryStore((s) => s.fetchCategories)
  useEffect(() => {
    void fetchCategories(ledgerId)
  }, [ledgerId, fetchCategories])
  const status: CategoryStatus = categories
    ? 'ready'
    : !categoriesLoading && categoriesError
      ? 'error'
      : 'loading'
  const retryCategories = useCallback(
    () => void fetchCategories(ledgerId, { force: true }),
    [ledgerId, fetchCategories]
  )

  const recentCategory = useRecentChoices(ledgerId, 'category')
  const recentPayment = useRecentChoices(ledgerId, 'payment')

  const [original, setOriginal] = useState<Transaction | undefined>(request.transaction)
  const mode: 'create' | 'edit' = original ? 'edit' : 'create'
  const [draft, setDraft] = useState<TransactionDraft>(() => initialDraftOf(request))
  const [baseline, setBaseline] = useState<TransactionDraft>(draft)
  // 내역이 빈 기존 거래를 열면 소분류 이름이 미리 채워진다. 그 값 그대로일 때만 안내를 보인다
  const [prefilledDescription, setPrefilledDescription] = useState<string | null>(() => {
    const source = request.transaction ?? request.template
    return source && hasEmptyDescription(source) ? source.category2 : null
  })
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  // 새 거래는 마지막에 쓴 결제수단을 미리 고른다. 사용자가 손대기 전까지는 draft에 합쳐서 보여 준다
  const [useLastPayment, setUseLastPayment] = useState(!request.transaction && !request.template)
  const [touched, setTouched] = useState(false)
  // 저장 후 계속 입력할 때 금액 칸으로 포커스를 돌려보내는 신호
  const [focusAmountSignal, setFocusAmountSignal] = useState(0)

  const lastPayment = useMemo(
    () =>
      useLastPayment && !touched && categories
        ? resolveLastPayment(recentPayment.recent, categories) || undefined
        : undefined,
    [useLastPayment, touched, categories, recentPayment.recent]
  )
  const withDefaults = useCallback(
    (value: TransactionDraft): TransactionDraft =>
      lastPayment && !value.paymentMethod1 ? { ...value, paymentMethod1: lastPayment } : value,
    [lastPayment]
  )
  const current = withDefaults(draft)
  const dirty = isDraftDirty(withDefaults(baseline), current)

  const update = useCallback(
    (patch: Partial<TransactionDraft>) => {
      if (!touched) {
        setBaseline(withDefaults(baseline))
        setTouched(true)
      }
      let next = { ...current, ...patch }
      if (patch.category2 !== undefined || patch.description !== undefined) {
        // 미리 채운 내역은 손대지 않았다면 새 소분류 이름을 따라가고, 직접 고치면 건드리지 않는다
        const base = patch.description !== undefined ? patch.description : current.description
        const result = retargetPrefilledDescription(
          base,
          prefilledDescription,
          patch.description !== undefined ? '' : (patch.category2 ?? '')
        )
        next = { ...next, description: result.description }
        if (result.prefilled !== prefilledDescription) setPrefilledDescription(result.prefilled)
      }
      setDraft(next)
    },
    [touched, baseline, current, withDefaults, prefilledDescription]
  )

  const setType = (type: TransactionType) => {
    if (type === current.type) return
    const keepCategory =
      !categories || hasCategory(categories, type, current.category1, current.category2)
    update({
      type,
      ...(keepCategory ? {} : { category1: '', category2: '' }),
    })
  }
  const setCategory1 = (category1: string) => update({ category1, category2: '' })
  const setPayment1 = (paymentMethod1: string) => update({ paymentMethod1, paymentMethod2: '' })

  const category1Options = useMemo(
    () => withCurrent(categories ? Object.keys(categories[current.type]) : [], current.category1),
    [categories, current.type, current.category1]
  )
  const category2Options = useMemo(
    () =>
      withCurrent(
        categories && current.category1 ? (categories[current.type][current.category1] ?? []) : [],
        current.category2
      ),
    [categories, current.type, current.category1, current.category2]
  )
  const payment1Options = useMemo(
    () => withCurrent(categories ? Object.keys(categories.payment) : [], current.paymentMethod1),
    [categories, current.paymentMethod1]
  )
  const payment2Options = useMemo(
    () =>
      withCurrent(
        categories && current.paymentMethod1
          ? (categories.payment[current.paymentMethod1] ?? [])
          : [],
        current.paymentMethod2
      ),
    [categories, current.paymentMethod1, current.paymentMethod2]
  )
  const recentCategories = useMemo(
    () =>
      categories ? resolveRecentCategories(recentCategory.recent, current.type, categories) : [],
    [categories, recentCategory.recent, current.type]
  )

  const recordMeta = original ? buildRecordMeta(original, nameOf) : null

  const submit = async (keepOpen: boolean): Promise<SubmitResult> => {
    if (saving || deleting || status !== 'ready') return { status: 'skipped' }
    const found = validateDraft(current)
    setErrors(found)
    if (Object.keys(found).length > 0) return { status: 'invalid', errors: found }
    // 수정에서 바뀐 게 없으면 쓰지 않고 닫는다
    if (mode === 'edit' && !dirty) {
      onFinish()
      return { status: 'skipped' }
    }
    if (!uid) return { status: 'skipped' }

    setSaving(true)
    try {
      const payload = buildSavePayload(current, ledgerId, original)
      if (original) {
        // 새 ID(다른 달로 옮긴 경우)는 쓰지 않는다. 드로어는 열 때의 거래 값으로 그려져 제목이 바뀌지 않는다
        await updateTransaction(ledgerId, original.id, payload, uid)
      } else {
        await addTransaction(payload, uid)
      }
      recentCategory.push(encodeRecentCategory(current.category1, current.category2))
      if (current.type === 'expense' && current.paymentMethod1) {
        recentPayment.push(current.paymentMethod1)
      }
      request.onSaved?.(payload.date)
      if (keepOpen && mode === 'create') {
        // 날짜·카테고리·결제수단은 두고 금액·내역·메모를 비운다(같은 내역이 조용히 다시 저장되지 않게)
        const next = nextEntryDraft(current)
        setTouched(true)
        setDraft(next)
        setBaseline(next)
        setErrors({})
        setSaving(false)
        setFocusAmountSignal((n) => n + 1)
      } else {
        onFinish()
      }
      return { status: 'saved' }
    } catch {
      // 오류 내용(저장 값 포함 가능)은 화면 문구로 쓰지 않는다. 입력값은 그대로 둔다
      setSaving(false)
      throw new Error('save-failed')
    }
  }

  const remove = async () => {
    if (!original || deleting) return
    setDeleting(true)
    try {
      await deleteTransaction(ledgerId, original.id)
      request.onDeleted?.()
      onFinish()
    } catch {
      setDeleting(false)
      throw new Error('delete-failed')
    }
  }

  /** 수정 중인 값 그대로 새 거래로 바꾼다(복사해서 새로 입력) */
  const copyAsNew = () => {
    setOriginal(undefined)
    setUseLastPayment(false)
    const copy = toCopyDraft(current)
    setTouched(true)
    setDraft(copy)
    setBaseline(copy)
    setErrors({})
    setFocusAmountSignal((n) => n + 1)
  }

  return {
    mode,
    draft: current,
    descriptionHint:
      prefilledDescription !== null && current.description === prefilledDescription
        ? PREFILLED_DESCRIPTION_HINT
        : undefined,
    dirty,
    errors,
    saving,
    deleting,
    status,
    retryCategories,
    category1Options,
    category2Options,
    payment1Options,
    payment2Options,
    recentCategories,
    recordMeta,
    focusAmountSignal,
    update,
    setType,
    setCategory1,
    setPayment1,
    clearError: (key: keyof DraftErrors) =>
      setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev)),
    submit,
    remove,
    copyAsNew,
  }
}
