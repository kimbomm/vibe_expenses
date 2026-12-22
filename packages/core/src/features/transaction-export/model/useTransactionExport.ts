import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useLedgerPermission } from '../../../hooks/useLedgerPermission'
import type { Transaction } from '../../../types'
import {
  EXPORT_RANGE_MESSAGES,
  buildExportFilename,
  remainingMonthKeys,
  resolveExportRange,
  type ExportPeriod,
  type ExportPeriodKind,
} from '../../../lib/export/exportPeriod'
import {
  exportFlowReducer,
  initialExportFlowState,
  type ExportStep,
} from '../../../lib/export/exportFlow'
import {
  fetchMonthForExport,
  formatTransactionForExport,
  TRANSACTION_NUMBER_HEADERS,
  getAllStartKey,
  getExportHeaders,
} from '../../../lib/export/transactionExporter'
import { downloadExcel } from '../../../lib/export/excelGenerator'

export interface TransactionExportProgress {
  /** 지금까지 가져온 개월 수 */
  loaded: number
  total: number
}

export interface UseTransactionExport {
  /** 내보내기 가능 여부(가계부 멤버면 viewer도 가능) */
  allowed: boolean
  /** ready(기간 선택) → exporting(n/m개월) → saved | empty | error */
  step: ExportStep
  period: ExportPeriod
  setPeriodKind: (kind: ExportPeriodKind) => void
  /** 직접 선택의 시작월·끝월('YYYY-MM'). 기간 종류를 custom으로 바꾼다 */
  setCustomRange: (startKey: string | undefined, endKey: string | undefined) => void
  /** 기간이 올바르지 않을 때 칸 아래 문구("시작월이 끝월보다 늦어요" 등). 없으면 null */
  rangeError: string | null
  /** 선택한 기간의 월 수(안내용 "n개월"). 기간이 올바르지 않으면 0 */
  monthCount: number
  /** "전체"가 시작하는 월 'YYYY-MM'(예: "2024-03부터 지금까지" 안내용) */
  allStartKey: string
  /** 내보내기 버튼을 누를 수 있는가 */
  canExport: boolean
  /** exporting·error에서의 진행 */
  progress: TransactionExportProgress | null
  /** saved일 때 저장한 파일 이름(날짜 포함) */
  filename: string | null
  /** saved일 때 내보낸 거래 수 */
  exportedCount: number
  /** error일 때 문구 */
  errorMessage: string | null
  /** [내보내기] */
  startExport: () => void
  /** [다시 시도] 이미 가져온 월은 건너뛰고 실패한 월부터 */
  retry: () => void
  /** 가져오는 중 취소 → ready(이미 가져온 월은 같은 기간이면 유지) */
  cancel: () => void
  /** empty·error에서 [기간 바꾸기] */
  changePeriod: () => void
  /** 닫기: 진행 중이면 중단 */
  close: () => void
}

const EXPORT_ERROR = '내보내지 못했어요. 다시 시도해 주세요'

/**
 * 거래 내보내기 시트·모달 공용 상태 기계. 옵션은 기간뿐이다.
 * 선택한 기간의 월만 월 단위(ledgers/{id}/transactions/{YYYY-MM}/items)로 순차 조회한다(사전 월 목록 조회 없음)
 */
export function useTransactionExport(ledgerId: string): UseTransactionExport {
  const { canView } = useLedgerPermission(ledgerId)
  const [flow, dispatch] = useReducer(exportFlowReducer, initialExportFlowState)
  const [period, setPeriod] = useState<ExportPeriod>({ kind: 'thisMonth' })
  const [progress, setProgress] = useState<TransactionExportProgress | null>(null)
  const [exportedCount, setExportedCount] = useState(0)

  // 월별로 가져온 결과(복호화된 값은 메모리에만 있다). 같은 기간 재시도에서 유지한다
  const loadedRef = useRef(new Map<string, Transaction[]>())
  const loadedPeriodRef = useRef<string>('')
  const runIdRef = useRef(0)
  const runningRef = useRef(false)

  useEffect(
    () => () => {
      runIdRef.current += 1
    },
    []
  )

  const allStartKey = useMemo(() => getAllStartKey(ledgerId), [ledgerId])
  const range = useMemo(
    () => resolveExportRange(period, { now: new Date(), allStartKey }),
    [period, allStartKey]
  )
  const rangeError = range.ok ? null : EXPORT_RANGE_MESSAGES[range.error]

  const setPeriodKind = useCallback((kind: ExportPeriodKind) => {
    setPeriod((prev) => ({ ...prev, kind }))
  }, [])
  const setCustomRange = useCallback((startKey?: string, endKey?: string) => {
    setPeriod({ kind: 'custom', startKey, endKey })
  }, [])

  const run = useCallback(async () => {
    if (!canView || !ledgerId || !range.ok || runningRef.current) return
    runningRef.current = true
    const runId = ++runIdRef.current
    const { monthKeys, startKey, endKey } = range
    const rangeId = `${ledgerId}|${startKey}|${endKey}`
    // 기간이 바뀌었으면 이전에 가져온 월을 버린다
    if (loadedPeriodRef.current !== rangeId) {
      loadedRef.current = new Map()
      loadedPeriodRef.current = rangeId
    }
    dispatch({ type: 'start' })
    setProgress({
      loaded:
        monthKeys.length - remainingMonthKeys(monthKeys, new Set(loadedRef.current.keys())).length,
      total: monthKeys.length,
    })

    try {
      for (const key of remainingMonthKeys(monthKeys, new Set(loadedRef.current.keys()))) {
        if (runId !== runIdRef.current) return
        const items = await fetchMonthForExport(ledgerId, key)
        if (runId !== runIdRef.current) return
        loadedRef.current.set(key, items)
        setProgress({ loaded: loadedRef.current.size, total: monthKeys.length })
      }

      const all = monthKeys
        .flatMap((key) => loadedRef.current.get(key) ?? [])
        .sort((a, b) => b.date.getTime() - a.date.getTime())

      if (all.length === 0) {
        dispatch({ type: 'empty' })
        return
      }

      const headers = getExportHeaders(false)
      const rows = all.map((t) => formatTransactionForExport(t, false))
      // xlsx는 파일을 만들 때만 내려받는다
      const { generateExcel } = await import('../../../lib/export/excelGenerator')
      const blob = await generateExcel(rows, headers, '거래내역', TRANSACTION_NUMBER_HEADERS)
      if (runId !== runIdRef.current) return
      const filename = buildExportFilename(period.kind, startKey, endKey, new Date())
      downloadExcel(blob, filename)
      setExportedCount(all.length)
      dispatch({ type: 'saved', filename })
    } catch {
      if (runId === runIdRef.current) dispatch({ type: 'failed', message: EXPORT_ERROR })
    } finally {
      runningRef.current = false
    }
  }, [canView, ledgerId, range, period.kind])

  const startExport = useCallback(() => {
    if (flow.step === 'ready') void run()
  }, [flow.step, run])

  const retry = useCallback(() => {
    if (flow.step === 'error') void run()
  }, [flow.step, run])

  const cancel = useCallback(() => {
    runIdRef.current += 1
    runningRef.current = false
    setProgress(null)
    dispatch({ type: 'cancel' })
  }, [])

  const changePeriod = useCallback(() => {
    setProgress(null)
    dispatch({ type: 'back-to-ready' })
  }, [])

  const close = useCallback(() => {
    runIdRef.current += 1
    runningRef.current = false
    loadedRef.current = new Map()
    loadedPeriodRef.current = ''
    setProgress(null)
    setExportedCount(0)
    dispatch({ type: 'back-to-ready' })
  }, [])

  return {
    allowed: canView,
    step: flow.step,
    period,
    setPeriodKind,
    setCustomRange,
    rangeError,
    monthCount: range.ok ? range.monthKeys.length : 0,
    allStartKey,
    canExport: canView && range.ok && flow.step === 'ready',
    progress: flow.step === 'exporting' || flow.step === 'error' ? progress : null,
    filename: flow.filename,
    exportedCount,
    errorMessage: flow.errorMessage,
    startExport,
    retry,
    cancel,
    changePeriod,
    close,
  }
}
