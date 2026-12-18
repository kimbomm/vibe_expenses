import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useAssetStore } from '@vibe/core/entities/asset/model/store'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { formatDateString } from '@vibe/core/lib/utils/format'
import { isLiabilityCategory } from '@vibe/core/lib/utils/asset'
import {
  createEmptyAssetDraft,
  draftFromAsset,
  draftToAssetUpdate,
  draftToNewAsset,
  hasAssetDraftErrors,
  isAssetDraftDirty,
  validateAssetDraft,
  type AssetDraft,
  type AssetDraftErrors,
} from '@vibe/core/features/asset-create/lib/assetDraft'
import type { AssetFormRequest } from './assetFormStore'

export type CategoryStatus = 'loading' | 'error' | 'ready'

export type AssetSubmitResult =
  | { status: 'invalid'; errors: AssetDraftErrors }
  | { status: 'saved' }
  | { status: 'skipped' }
  | { status: 'missing' }

/** 현재 선택값이 목록에 없으면(삭제된 카테고리 등) 끝에 붙여 수정 화면에서 값이 사라지지 않게 한다 */
function withCurrent(options: string[], current: string): string[] {
  return current && !options.includes(current) ? [...options, current] : options
}

/**
 * PC 자산 폼(추가·수정)의 상태와 동작. 화면(AssetFormModal)은 이 훅이 돌려주는 값만 그린다.
 * Firestore는 직접 부르지 않고 자산·카테고리 스토어를 거친다(암호화·변경 감지는 스토어가 한다)
 */
export function useAssetFormModal(request: AssetFormRequest, onFinish: () => void) {
  const { ledgerId, asset } = request
  const uid = useAuthStore((s) => s.user?.uid)
  const nameOf = useLedgerMemberName(ledgerId)
  const addAsset = useAssetStore((s) => s.addAsset)
  const updateAsset = useAssetStore((s) => s.updateAsset)
  const fetchAssets = useAssetStore((s) => s.fetchAssets)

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
  const assetCategories = categories?.asset

  const mode: 'create' | 'edit' = asset ? 'edit' : 'create'
  const [baseline] = useState<AssetDraft>(() =>
    asset ? draftFromAsset(asset) : createEmptyAssetDraft()
  )
  const [draft, setDraft] = useState<AssetDraft>(baseline)
  const [errors, setErrors] = useState<AssetDraftErrors>({})
  const [saving, setSaving] = useState(false)
  const [missing, setMissing] = useState(false)

  const dirty = isAssetDraftDirty(baseline, draft)
  const liability = !!draft.category1 && isLiabilityCategory(draft.category1, assetCategories)

  const update = useCallback((patch: Partial<AssetDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }, [])
  const setCategory1 = (category1: string) => update({ category1, category2: '' })

  const category1Options = useMemo(
    () => withCurrent(assetCategories ? Object.keys(assetCategories) : [], draft.category1),
    [assetCategories, draft.category1]
  )
  const category2Options = useMemo(
    () =>
      withCurrent(
        assetCategories && draft.category1 ? (assetCategories[draft.category1] ?? []) : [],
        draft.category2
      ),
    [assetCategories, draft.category1, draft.category2]
  )

  const recordMeta = asset
    ? `${nameOf(asset.createdBy)} 작성 · ${formatDateString(asset.createdAt, 'M월 d일')} · 마지막 수정 ${formatDateString(asset.updatedAt, 'M월 d일')}`
    : null

  const submit = async (): Promise<AssetSubmitResult> => {
    if (saving || status !== 'ready') return { status: 'skipped' }
    const found = validateAssetDraft(draft)
    setErrors(found)
    if (hasAssetDraftErrors(found)) return { status: 'invalid', errors: found }
    // 수정에서 바뀐 게 없으면 쓰지 않고 닫는다(이력도 만들지 않는다)
    if (asset && !dirty) {
      onFinish()
      return { status: 'skipped' }
    }
    if (!uid) return { status: 'skipped' }

    setSaving(true)
    try {
      let savedId: string
      if (asset) {
        await updateAsset(ledgerId, asset.id, draftToAssetUpdate(asset, draft), uid)
        savedId = asset.id
      } else {
        savedId = await addAsset(draftToNewAsset(ledgerId, draft), uid)
      }
      request.onSaved?.(savedId)
      onFinish()
      return { status: 'saved' }
    } catch (error) {
      setSaving(false)
      // 수정하는 사이 다른 멤버가 지운 자산. 오류 내용(값 포함 가능)은 화면 문구로 쓰지 않는다
      if (error instanceof Error && error.message === 'Asset not found') {
        // 다른 멤버가 지웠다. 목록을 새로 받아 목록·합계에서 행을 뺀다
        void fetchAssets(ledgerId)
        setMissing(true)
        return { status: 'missing' }
      }
      throw new Error('save-failed')
    }
  }

  return {
    mode,
    draft,
    dirty,
    errors,
    saving,
    missing,
    liability,
    status,
    retryCategories,
    category1Options,
    category2Options,
    recordMeta,
    update,
    setCategory1,
    clearError: (key: keyof AssetDraftErrors) =>
      setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev)),
    submit,
  }
}
