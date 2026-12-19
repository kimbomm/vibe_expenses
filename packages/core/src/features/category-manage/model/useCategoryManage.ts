import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCategoryStore } from '../../../entities/category/model/store'
import { useLedgerPermission } from '../../../hooks/useLedgerPermission'
import { failure, type ActionResult } from '../../../lib/actionResult'
import { shouldRetryFetch } from '../../../lib/fetchRetry'
import type { CategoryMap, CategoryType } from '../../../types'
import {
  VIEWER_DENIED_MESSAGE,
  buildGroups,
  isLockedGroup,
  LIABILITY_LOCK_REASON,
  validateCategoryName,
  type CategoryGroupView,
} from '../lib/categoryRules'

const EMPTY_MAP: CategoryMap = {}

export interface UseCategoryManageResult {
  /** 선택한 종류의 대분류와 소분류(색은 이름 해시, 입력 UI 없음) */
  groups: CategoryGroupView[]
  /** 처음 불러오는 중(캐시가 있으면 false) */
  loading: boolean
  /** 조회 실패 문구(없으면 null). 저장 실패와는 별개 */
  error: string | null
  /** 실패한 조회를 1회 다시 한다(캐시 무시). 오류가 없거나 조회 중이면 아무것도 하지 않는다 */
  retry: () => Promise<void>
  /** 추가·수정·삭제 가능(owner·editor). false면 화면은 보기 전용 띠를 보이고 쓰기 UI를 숨긴다 */
  canEdit: boolean
  /** 쓰기 요청이 진행 중이다(버튼 비활성·중복 제출 방지) */
  saving: boolean
  /** 대분류 이름 검사: 문구 또는 null. renamingFrom은 이름 변경 중인 기존 이름 */
  validateGroupName: (name: string, renamingFrom?: string) => string | null
  /** 소분류 이름 검사(같은 대분류 안에서만 중복) */
  validateSubName: (group: string, name: string, renamingFrom?: string) => string | null
  /** 부채 등 잠긴 대분류의 이유(아니면 null) */
  getLockReason: (group: string) => string | null
  addGroup: (name: string) => Promise<ActionResult>
  renameGroup: (oldName: string, newName: string) => Promise<ActionResult>
  /** 하위 소분류도 함께 삭제된다(확인 시트 문구는 화면). 부채는 실패 결과 */
  deleteGroup: (name: string) => Promise<ActionResult>
  addSub: (group: string, name: string) => Promise<ActionResult>
  renameSub: (group: string, oldName: string, newName: string) => Promise<ActionResult>
  deleteSub: (group: string, name: string) => Promise<ActionResult>
}

/**
 * 카테고리 2단계 관리(모바일 목록·PC 2열이 같이 쓴다). alert·confirm 없이 결과를 반환한다.
 * 읽기: 가계부를 처음 열 때만 1회(store 캐시 10분 안이면 0회). 저장은 종류별 문서 한 번 쓰기.
 * 이름 변경·삭제는 기존 거래의 카테고리 이름을 바꾸지 않는다(결정 23, 안내는 화면 문구).
 * 소분류를 다른 대분류로 옮기는 동작은 없다(셸은 소속 대분류를 읽기 전용으로 보인다).
 */
export function useCategoryManage(
  ledgerId: string | undefined,
  type: CategoryType
): UseCategoryManageResult {
  const { canEdit } = useLedgerPermission(ledgerId)
  const ledgerCategories = useCategoryStore((s) => (ledgerId ? s.categories[ledgerId] : undefined))
  const storeLoading = useCategoryStore((s) => (ledgerId ? s.loading[ledgerId] : undefined))
  const error = useCategoryStore((s) => s.error)
  const fetchCategories = useCategoryStore((s) => s.fetchCategories)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (ledgerId) void fetchCategories(ledgerId)
  }, [ledgerId, fetchCategories])

  const map = ledgerCategories?.[type] ?? EMPTY_MAP
  const loading = !!ledgerId && !error && (storeLoading ?? !ledgerCategories)
  const groups = useMemo(() => buildGroups(type, map), [type, map])

  const retry = useCallback(async () => {
    if (ledgerId && shouldRetryFetch(error, !!storeLoading)) {
      await fetchCategories(ledgerId, { force: true })
    }
  }, [ledgerId, error, storeLoading, fetchCategories])

  const validateGroupName = useCallback(
    (name: string, renamingFrom?: string) =>
      validateCategoryName(name, Object.keys(map), renamingFrom),
    [map]
  )
  const validateSubName = useCallback(
    (group: string, name: string, renamingFrom?: string) =>
      validateCategoryName(name, map[group] ?? [], renamingFrom),
    [map]
  )
  const getLockReason = useCallback(
    (group: string) => (isLockedGroup(type, group, map) ? LIABILITY_LOCK_REASON : null),
    [type, map]
  )

  /** 권한 확인 → 저장 → 진행 상태·오류 처리를 한 곳에서 한다 */
  const run = useCallback(
    async (
      precheck: () => string | null,
      action: (id: string) => Promise<void>,
      errMsg: string
    ) => {
      if (!ledgerId || !canEdit) return failure(VIEWER_DENIED_MESSAGE)
      const message = precheck()
      if (message) return failure(message)
      setSaving(true)
      try {
        await action(ledgerId)
        return { ok: true } as const
      } catch {
        return failure(errMsg)
      } finally {
        setSaving(false)
      }
    },
    [ledgerId, canEdit]
  )

  const addGroup = useCallback<UseCategoryManageResult['addGroup']>(
    (name) =>
      run(
        () => validateGroupName(name),
        (id) => useCategoryStore.getState().addCategory1(id, type, name.trim()),
        '카테고리를 추가하지 못했어요. 잠시 후 다시 시도해 주세요'
      ),
    [run, validateGroupName, type]
  )

  const renameGroup = useCallback<UseCategoryManageResult['renameGroup']>(
    (oldName, newName) =>
      run(
        () => getLockReason(oldName) ?? validateGroupName(newName, oldName),
        (id) => useCategoryStore.getState().updateCategory1(id, type, oldName, newName.trim()),
        '이름을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요'
      ),
    [run, getLockReason, validateGroupName, type]
  )

  const deleteGroup = useCallback<UseCategoryManageResult['deleteGroup']>(
    (name) =>
      run(
        () => getLockReason(name),
        (id) => useCategoryStore.getState().deleteCategory1(id, type, name),
        '카테고리를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요'
      ),
    [run, getLockReason, type]
  )

  const addSub = useCallback<UseCategoryManageResult['addSub']>(
    (group, name) =>
      run(
        () => validateSubName(group, name),
        (id) => useCategoryStore.getState().addCategory2(id, type, group, name.trim()),
        '카테고리를 추가하지 못했어요. 잠시 후 다시 시도해 주세요'
      ),
    [run, validateSubName, type]
  )

  const renameSub = useCallback<UseCategoryManageResult['renameSub']>(
    (group, oldName, newName) =>
      run(
        () => validateSubName(group, newName, oldName),
        (id) =>
          useCategoryStore.getState().updateCategory2(id, type, group, oldName, newName.trim()),
        '이름을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요'
      ),
    [run, validateSubName, type]
  )

  const deleteSub = useCallback<UseCategoryManageResult['deleteSub']>(
    (group, name) =>
      run(
        () => null,
        (id) => useCategoryStore.getState().deleteCategory2(id, type, group, name),
        '카테고리를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요'
      ),
    [run, type]
  )

  return {
    groups,
    loading,
    error,
    retry,
    canEdit,
    saving,
    validateGroupName,
    validateSubName,
    getLockReason,
    addGroup,
    renameGroup,
    deleteGroup,
    addSub,
    renameSub,
    deleteSub,
  }
}
