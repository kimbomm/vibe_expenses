import { useCallback, useEffect, useReducer, useRef } from 'react'
import { useLedgerPermission } from '../../../hooks/useLedgerPermission'
import { parseExcelFile } from '../../../lib/import/excelParser'
import { validateCategoryRows, type ValidatedCategory } from '../../../lib/import/categoryValidator'
import {
  findUsedCategories,
  importCategories,
  summarizeCategories,
  type UsedCategory,
} from '../../../lib/import/categoryImporter'
import {
  createImportFlowState,
  importFlowReducer,
  isExcelFileName,
  type ImportStep,
} from '../../../lib/import/importFlow'
import { toImportIssues, type ImportIssue } from '../../../lib/import/importIssues'
import { downloadSampleFile } from '../../../lib/import/samples'

export interface CategoryImportResult {
  /** 적용 후 대분류 수(종류 합계). 0이면 "파일에 카테고리가 없어요" */
  category1Count: number
  /** 적용 후 소분류 수(종류 합계) */
  category2Count: number
  /** 확인이 필요한 행(건너뛴다) */
  issues: ImportIssue[]
  /** 이 파일로 바뀌는 카테고리 가운데 이미 거래에 쓰인 것(캐시된 거래 기준). 비면 경고 없음 */
  usedCategories: UsedCategory[]
}

export interface UseCategoryImport {
  /** editor 이상. false면 모든 동작이 무시된다 */
  allowed: boolean
  /** select → reading → result → (UI 확인 시트) → applying → done, 오류는 error */
  step: ImportStep
  fileName: string | null
  result: CategoryImportResult | null
  /** error일 때. kind=read → [다른 파일 고르기], kind=apply → [다시 시도] */
  error: { kind: 'read' | 'apply'; message: string } | null
  selectFile: (file: File) => void
  cancelReading: () => void
  /**
   * 덮어쓰기 적용. UI가 "카테고리를 바꿀까요?" 확인을 받은 뒤에만 호출한다.
   * result 단계(또는 적용 실패 후 다시 시도)에서만 동작하고, 대분류가 0개면 아무것도 하지 않는다
   */
  applyOverwrite: () => void
  close: () => void
  reset: () => void
  downloadSample: () => void
}

const READ_ERROR = '파일을 읽지 못했어요. 엑셀(.xlsx, .xls) 파일인지 확인해 주세요'
const APPLY_ERROR = '카테고리를 바꾸지 못했어요. 다시 시도해 주세요'

/**
 * 카테고리 가져오기 시트·모달 공용 상태 기계.
 * 적용은 종류별 setDoc(mergeFields) 한 번씩(importCategories → updateCategoryGroup → setCategoryGroup)
 */
export function useCategoryImport(ledgerId: string): UseCategoryImport {
  const { canEdit } = useLedgerPermission(ledgerId)
  const [state, dispatch] = useReducer(
    importFlowReducer<CategoryImportResult>,
    createImportFlowState<CategoryImportResult>()
  )
  const validRef = useRef<ValidatedCategory[]>([])
  const runIdRef = useRef(0)
  const applyingRef = useRef(false)

  useEffect(
    () => () => {
      runIdRef.current += 1
    },
    []
  )

  const reset = useCallback(() => {
    runIdRef.current += 1
    applyingRef.current = false
    validRef.current = []
    dispatch({ type: 'reset' })
  }, [])

  const selectFile = useCallback(
    (file: File) => {
      if (!canEdit || !ledgerId) return
      if (state.step === 'reading' || state.step === 'applying') return

      const runId = ++runIdRef.current
      validRef.current = []
      dispatch({ type: 'file-chosen', fileName: file.name })

      void (async () => {
        try {
          if (!isExcelFileName(file.name)) throw new Error('unsupported')
          const rows = await parseExcelFile(file)
          if (runId !== runIdRef.current) return
          const validated = validateCategoryRows(rows)
          validRef.current = validated.valid
          const summary = summarizeCategories(validated.valid)
          dispatch({
            type: 'read-succeeded',
            result: {
              ...summary,
              issues: toImportIssues(validated.invalid),
              usedCategories:
                validated.valid.length > 0 ? findUsedCategories(ledgerId, validated.valid) : [],
            },
          })
        } catch {
          if (runId !== runIdRef.current) return
          dispatch({ type: 'read-failed', message: READ_ERROR })
        }
      })()
    },
    [canEdit, ledgerId, state.step]
  )

  const cancelReading = useCallback(() => {
    if (state.step === 'reading') reset()
  }, [state.step, reset])

  const applyOverwrite = useCallback(() => {
    if (!canEdit || applyingRef.current) return
    const canRetry = state.step === 'error' && state.error?.kind === 'apply'
    if (state.step !== 'result' && !canRetry) return
    if (validRef.current.length === 0 || (state.result?.category1Count ?? 0) === 0) return

    applyingRef.current = true
    const runId = ++runIdRef.current
    dispatch({ type: 'apply-started' })

    void (async () => {
      try {
        await importCategories(validRef.current, ledgerId)
        if (runId === runIdRef.current) dispatch({ type: 'apply-succeeded' })
      } catch {
        if (runId === runIdRef.current) dispatch({ type: 'apply-failed', message: APPLY_ERROR })
      } finally {
        applyingRef.current = false
      }
    })()
  }, [canEdit, ledgerId, state.step, state.error, state.result])

  return {
    allowed: canEdit,
    step: state.step,
    fileName: state.fileName,
    result: state.result,
    error: state.error,
    selectFile,
    cancelReading,
    applyOverwrite,
    close: reset,
    reset,
    downloadSample: () => downloadSampleFile('category'),
  }
}
