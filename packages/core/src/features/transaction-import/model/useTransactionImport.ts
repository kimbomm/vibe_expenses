import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useLedgerPermission } from '../../../hooks/useLedgerPermission'
import { getDefaultCategories } from '../../../entities/category/api/categoryApi'
import { parseExcelFile } from '../../../lib/import/excelParser'
import { validateTransactionRows } from '../../../lib/import/transactionValidator'
import type { ValidatedTransaction } from '../../../lib/import/transactionValidator'
import { addTransactionsFrom } from '../../../lib/import/transactionImporter'
import {
  createImportFlowState,
  importFlowReducer,
  isExcelFileName,
  type ImportStep,
} from '../../../lib/import/importFlow'
import { toImportIssues, type ImportIssue } from '../../../lib/import/importIssues'
import { downloadSampleFile } from '../../../lib/import/samples'

export interface TransactionImportResult {
  /** 추가할 수 있는 거래 수 */
  validCount: number
  /** 확인이 필요한 행(건너뛰고 추가한다). 행 번호 오름차순 */
  issues: ImportIssue[]
}

export interface TransactionImportProgress {
  /** 지금까지 추가된 건수 */
  added: number
  total: number
}

export interface UseTransactionImport {
  /** 이 가계부에서 가져오기를 할 수 있는가(editor 이상). false면 모든 동작이 무시된다 */
  allowed: boolean
  /** select → reading → result → applying → done, 오류는 error */
  step: ImportStep
  fileName: string | null
  /** step이 result일 때(그 뒤 applying·done·추가 실패 error에도 유지) */
  result: TransactionImportResult | null
  /** applying·done·error(apply)에서의 진행. 그 밖에는 null */
  progress: TransactionImportProgress | null
  /** error일 때. kind=read → [다른 파일 고르기], kind=apply → [이어서 추가] */
  error: { kind: 'read' | 'apply'; message: string } | null
  /** 오류(apply) 뒤 이어서 추가할 수 있는가 = 남은 행이 있다 */
  canResume: boolean
  /** 파일을 고르면 곧바로 읽고 검증한다(select·error 단계에서) */
  selectFile: (file: File) => void
  /** 읽는 중 취소 → select */
  cancelReading: () => void
  /** result에서 "n건 추가하기". validCount가 0이면 아무것도 하지 않는다 */
  startImport: () => void
  /** 추가 중 실패 뒤 남은 행부터 이어서 추가 */
  resume: () => void
  /** 닫기: 읽기·추가를 중단하고 처음으로. 이미 추가된 건은 남는다 */
  close: () => void
  /** 다른 파일 고르기(처음으로) */
  reset: () => void
  /** 샘플 파일 받기 */
  downloadSample: () => void
}

const READ_ERROR = '파일을 읽지 못했어요. 엑셀(.xlsx, .xls) 파일인지 확인해 주세요'
const APPLY_ERROR = '거래를 추가하지 못했어요. 나머지는 다시 시도해 주세요'

/**
 * 거래 가져오기 시트(모바일)·모달(PC) 공용 상태 기계.
 * 마이그레이션 모드(카테고리·결제수단 검증 생략)로 검증하고, 저장은 기존 store 경로(암호화 포함)를 쓴다
 */
export function useTransactionImport(ledgerId: string): UseTransactionImport {
  const { canEdit } = useLedgerPermission(ledgerId)
  const [state, dispatch] = useReducer(
    importFlowReducer<TransactionImportResult>,
    createImportFlowState<TransactionImportResult>()
  )
  const [progress, setProgress] = useState<TransactionImportProgress | null>(null)

  const validRef = useRef<ValidatedTransaction[]>([])
  const nextIndexRef = useRef(0)
  const runIdRef = useRef(0)
  const applyingRef = useRef(false)

  // 닫히거나 언마운트되면 진행 중인 읽기·추가를 멈춘다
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
    nextIndexRef.current = 0
    setProgress(null)
    dispatch({ type: 'reset' })
  }, [])

  const selectFile = useCallback(
    (file: File) => {
      if (!canEdit || !ledgerId) return
      if (state.step === 'reading' || state.step === 'applying') return

      const runId = ++runIdRef.current
      validRef.current = []
      nextIndexRef.current = 0
      setProgress(null)
      dispatch({ type: 'file-chosen', fileName: file.name })

      void (async () => {
        try {
          if (!isExcelFileName(file.name)) throw new Error('unsupported')
          const rows = await parseExcelFile(file)
          if (runId !== runIdRef.current) return
          const validated = validateTransactionRows(rows, getDefaultCategories(), {
            skipCategoryValidation: true,
          })
          validRef.current = validated.valid
          dispatch({
            type: 'read-succeeded',
            result: {
              validCount: validated.valid.length,
              issues: toImportIssues(validated.invalid),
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

  const runFrom = useCallback(
    async (startIndex: number) => {
      if (applyingRef.current) return
      applyingRef.current = true
      const runId = ++runIdRef.current
      const items = validRef.current
      dispatch({ type: 'apply-started' })
      setProgress({ added: startIndex, total: items.length })

      try {
        const outcome = await addTransactionsFrom(items, ledgerId, startIndex, {
          shouldStop: () => runId !== runIdRef.current,
          onProgress: (added, total) => {
            if (runId === runIdRef.current) setProgress({ added, total })
          },
        })
        if (runId !== runIdRef.current) return // 닫힘: 추가된 건은 남고 화면은 이미 초기화됨
        nextIndexRef.current = outcome.nextIndex
        if (outcome.error) dispatch({ type: 'apply-failed', message: APPLY_ERROR })
        else dispatch({ type: 'apply-succeeded' })
      } catch {
        if (runId === runIdRef.current) dispatch({ type: 'apply-failed', message: APPLY_ERROR })
      } finally {
        // 닫힌 뒤 늦게 끝난 실행이 새 실행의 플래그를 풀지 않게 한다
        if (runId === runIdRef.current) applyingRef.current = false
      }
    },
    [ledgerId]
  )

  const startImport = useCallback(() => {
    if (!canEdit || state.step !== 'result' || validRef.current.length === 0) return
    void runFrom(0)
  }, [canEdit, state.step, runFrom])

  const resume = useCallback(() => {
    if (!canEdit) return
    if (state.step !== 'error' || state.error?.kind !== 'apply') return
    if (nextIndexRef.current >= validRef.current.length) return
    void runFrom(nextIndexRef.current)
  }, [canEdit, state.step, state.error, runFrom])

  const canResume =
    state.step === 'error' &&
    state.error?.kind === 'apply' &&
    (progress?.added ?? 0) < (progress?.total ?? 0)

  return {
    allowed: canEdit,
    step: state.step,
    fileName: state.fileName,
    result: state.result,
    progress,
    error: state.error,
    canResume,
    selectFile,
    cancelReading,
    startImport,
    resume,
    close: reset,
    reset,
    downloadSample: () => downloadSampleFile('transaction'),
  }
}
