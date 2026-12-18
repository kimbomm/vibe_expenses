import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { AmountKeypad } from '@vibe/ui-mobile/AmountKeypad'
import { FormSheet } from '@vibe/ui-mobile/FormSheet'
import { TextArea } from '@vibe/ui-mobile/TextArea'
import { TextField } from '@vibe/ui-mobile/TextField'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import {
  LIABILITY_BALANCE_HINT,
  assetBalanceLabel,
  createEmptyAssetDraft,
  draftFromAsset,
  draftToAssetUpdate,
  draftToNewAsset,
  hasAssetDraftErrors,
  isAssetDraftDirty,
  validateAssetDraft,
  type AssetDraft,
} from '@vibe/core/features/asset-create/lib/assetDraft'
import { cn } from '@vibe/core/lib/utils'
import {
  MAX_TRANSACTION_AMOUNT,
  applyAmountKey,
  formatAmountDigits,
  type AmountKey,
} from '@vibe/core/lib/utils/amountInput'
import { isLiabilityCategory } from '@vibe/core/lib/utils/asset'
import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import type { CategoryMap } from '@vibe/core/types'
import { CategoryPickerSheet } from '../../../../shared/CategoryPickerSheet'
import type { AssetSheetRequest } from '../../model/useAssetSheet'

const EMPTY_MAP: CategoryMap = {}

interface AssetFormSheetProps {
  request: AssetSheetRequest
  onClose: () => void
}

/**
 * 자산 추가·수정 바텀시트. 이름·종류·잔액만 채우면 저장되고 메모는 선택이다.
 * 저장은 기존 store(암호화, 바뀐 필드만 저장, 값이 같으면 이력 없음)로만 하며
 * 실패하면 시트를 닫지 않고 입력값을 유지한다. 종류가 부채면 "잔액"이 "남은 금액"으로 바뀐다.
 */
export function AssetFormSheet({ request, onClose }: AssetFormSheetProps) {
  const { ledgerId } = request
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const addAsset = useAssetStore((state) => state.addAsset)
  const updateAsset = useAssetStore((state) => state.updateAsset)
  const fetchAssets = useAssetStore((state) => state.fetchAssets)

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

  const editing = request.kind === 'edit' ? request.asset : null
  const [initial] = useState<AssetDraft>(() =>
    editing ? draftFromAsset(editing) : createEmptyAssetDraft()
  )
  const [draft, setDraft] = useState<AssetDraft>(initial)
  // 잔액 수정으로 열었으면 키패드가 열린 채, 아니면 이름부터 입력하도록 닫아 둔다
  const [keypadOpen, setKeypadOpen] = useState(request.kind === 'edit' && request.focusBalance)
  const [memoOpen, setMemoOpen] = useState(initial.memo !== '')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const balanceRef = useRef<HTMLDivElement>(null)

  // 낮은 화면에서 키패드가 열리면 본문이 짧아져 잔액이 가려질 수 있어, 열릴 때 잔액이 보이게 맞춘다
  useEffect(() => {
    if (!keypadOpen) return
    const frame = requestAnimationFrame(() =>
      balanceRef.current?.scrollIntoView({ block: 'nearest' })
    )
    return () => cancelAnimationFrame(frame)
  }, [keypadOpen])

  const assetMap = ledgerCategories?.asset ?? EMPTY_MAP
  const category1List = useMemo(() => Object.keys(assetMap), [assetMap])
  const getCategory2List = useCallback((c1: string) => assetMap[c1] ?? [], [assetMap])

  const dirty = isAssetDraftDirty(initial, draft)
  const errors = submitted ? validateAssetDraft(draft) : {}
  const isLiability = isLiabilityCategory(draft.category1, assetMap)
  const balanceLabel = assetBalanceLabel(isLiability)
  const atMax = draft.balance >= MAX_TRANSACTION_AMOUNT

  const update = (patch: Partial<AssetDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
    setSaveError(null)
  }

  const handleKey = (key: AmountKey) => update({ balance: applyAmountKey(draft.balance, key) })

  const handleSelectCategory = (category1: string, category2: string) => {
    update({ category1, category2 })
    setPickerOpen(false)
  }

  const goManageCategories = () => {
    onClose()
    navigate(ROUTES.categories({ ledgerId }))
  }

  const handleSubmit = async () => {
    setSubmitted(true)
    if (hasAssetDraftErrors(validateAssetDraft(draft))) return
    if (!user) return
    // 고친 것이 없으면 저장하지 않는다(쓰기·이력 없음)
    if (editing && !dirty) {
      onClose()
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      if (editing) {
        await updateAsset(ledgerId, editing.id, draftToAssetUpdate(editing, draft), user.uid)
      } else {
        await addAsset(draftToNewAsset(ledgerId, draft), user.uid)
      }
      showToast('자산을 저장했어요')
      request.onSaved?.()
      onClose()
    } catch (error) {
      if (error instanceof Error && error.message === 'Asset not found') {
        // 수정하는 사이 다른 멤버가 지웠다. 목록을 새로 받아 화면을 맞춘다
        showToast('이 자산은 이미 삭제됐어요')
        void fetchAssets(ledgerId)
        onClose()
        return
      }
      // 입력값은 그대로 두고 시트 안에서 알린다. 저장 버튼이 다시 시도다
      setSaveError('저장하지 못했어요. 입력한 내용은 그대로 있어요. 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  const categoryLabel =
    draft.category1 && draft.category2 ? `${draft.category1} · ${draft.category2}` : ''

  return (
    <>
      <FormSheet
        open
        onClose={onClose}
        onSubmit={handleSubmit}
        title={editing ? '자산 수정' : '자산 추가'}
        submitLabel="저장"
        submitting={saving}
        // 카테고리를 아직 못 받았으면 저장만 막는다(이름·잔액은 계속 입력할 수 있다)
        submitDisabled={!categoriesLoaded}
        dirty={dirty}
        aboveSubmit={keypadOpen ? <AmountKeypad onKey={handleKey} /> : null}
      >
        {saveError ? (
          <p role="alert" className="rounded-xl bg-secondary px-4 py-3 text-body-d text-expense">
            {saveError}
          </p>
        ) : null}

        <TextField
          label="자산 이름"
          value={draft.name}
          onChange={(event) => update({ name: event.target.value })}
          onFocus={() => setKeypadOpen(false)}
          placeholder="예: 신한 입출금"
          error={errors.name}
          autoComplete="off"
          enterKeyHint="done"
        />

        <div>
          <span className="mb-1.5 block text-label font-medium text-muted-foreground">종류</span>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            disabled={!categoriesLoaded}
            aria-haspopup="dialog"
            aria-invalid={errors.category ? true : undefined}
            className={cn(
              'flex h-12 w-full items-center justify-between gap-2 rounded-xl border bg-background px-4 text-left text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50',
              errors.category ? 'border-expense' : 'border-input'
            )}
          >
            {!categoriesLoaded && !categoriesFailed ? (
              <span
                aria-hidden="true"
                className="h-4 w-32 rounded-md bg-muted motion-safe:animate-pulse"
              />
            ) : categoryLabel ? (
              <span className="flex min-w-0 items-center gap-2">
                <i
                  aria-hidden="true"
                  className="h-2.5 w-2.5 flex-none rounded-full"
                  style={{ backgroundColor: getCategoryColor(draft.category1).cssVar }}
                />
                <span className="truncate">{categoryLabel}</span>
              </span>
            ) : (
              <span className="text-muted-foreground">
                {categoriesFailed ? '카테고리를 불러오지 못했어요' : '종류를 골라 주세요'}
              </span>
            )}
            <ChevronDown className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
          </button>
          {errors.category ? (
            <p className="mt-1.5 text-label text-expense">{errors.category}</p>
          ) : categoriesFailed ? (
            <button
              type="button"
              onClick={() => void fetchCategories(ledgerId, { force: true })}
              className="mt-1 inline-flex h-11 items-center text-body-d font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              다시 시도
            </button>
          ) : null}
        </div>

        {/* 낮은 화면에서 키패드가 열려 본문이 짧아져도 금액은 항상 보이도록 위에 붙여 둔다 */}
        <div ref={balanceRef} className="sticky -top-2 z-10 -mx-4 bg-background px-4 pt-1 pb-1">
          <button
            type="button"
            onClick={() => setKeypadOpen(true)}
            aria-label={`${balanceLabel} 입력, 현재 ${formatAmountDigits(draft.balance)}원`}
            className={cn(
              'block w-full rounded-xl py-1 text-right focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
              errors.balance && 'ring-1 ring-expense'
            )}
          >
            <span className="block text-label text-muted-foreground">{balanceLabel}</span>
            <span aria-live="polite" aria-atomic="true">
              <span
                className={cn(
                  'text-[40px] leading-[48px] font-bold tabular-nums',
                  draft.balance === 0 && 'text-muted-foreground'
                )}
              >
                {formatAmountDigits(draft.balance)}
              </span>
              <span className="ml-1 text-[24px] font-bold">원</span>
            </span>
          </button>
          {errors.balance ? (
            <p className="mt-1 text-right text-label text-expense">{errors.balance}</p>
          ) : atMax ? (
            <p className="mt-1 text-right text-label text-muted-foreground">
              최대 {formatAmountDigits(MAX_TRANSACTION_AMOUNT)}원까지 입력할 수 있어요
            </p>
          ) : isLiability ? (
            <p className="mt-1 text-right text-label text-muted-foreground">
              {LIABILITY_BALANCE_HINT}
            </p>
          ) : null}
        </div>

        <div>
          <button
            type="button"
            aria-expanded={memoOpen}
            onClick={() => setMemoOpen((v) => !v)}
            className="flex h-11 items-center text-body-d font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {memoOpen ? '메모 접기' : '메모'}
          </button>
          {memoOpen ? (
            <TextArea
              label="메모"
              optional
              className="mt-2"
              value={draft.memo}
              onChange={(event) => update({ memo: event.target.value })}
              onFocus={() => setKeypadOpen(false)}
            />
          ) : null}
        </div>
      </FormSheet>

      {pickerOpen ? (
        <CategoryPickerSheet
          open
          title="종류"
          onClose={() => setPickerOpen(false)}
          onSelect={handleSelectCategory}
          category1List={category1List}
          getCategory2List={getCategory2List}
          selectedCategory1={draft.category1}
          selectedCategory2={draft.category2}
          onManage={goManageCategories}
          emptyDescription="자산 카테고리를 만들어야 자산을 저장할 수 있어요."
        />
      ) : null}
    </>
  )
}
