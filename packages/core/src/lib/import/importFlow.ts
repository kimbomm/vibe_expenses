/**
 * 가져오기 시트·모달 공용 단계 상태 기계 (순수 함수)
 *
 * select → reading → result → applying → done
 *                 ↘ error(read)      ↘ error(apply) → (이어서) applying
 * 거래·카테고리 가져오기 훅이 같은 전이를 쓴다. UI는 step만 보고 화면을 고른다
 */

export type ImportStep = 'select' | 'reading' | 'result' | 'applying' | 'done' | 'error'

/** read: 파일을 읽지 못함(다른 파일 고르기), apply: 추가·적용 중 실패(다시 시도·이어서 추가) */
export type ImportErrorKind = 'read' | 'apply'

export interface ImportFlowState<R> {
  step: ImportStep
  fileName: string | null
  result: R | null
  error: { kind: ImportErrorKind; message: string } | null
}

export type ImportFlowAction<R> =
  | { type: 'file-chosen'; fileName: string }
  | { type: 'read-succeeded'; result: R }
  | { type: 'read-failed'; message: string }
  | { type: 'apply-started' }
  | { type: 'apply-succeeded' }
  | { type: 'apply-failed'; message: string }
  | { type: 'reset' }

export function createImportFlowState<R>(): ImportFlowState<R> {
  return { step: 'select', fileName: null, result: null, error: null }
}

export function importFlowReducer<R>(
  state: ImportFlowState<R>,
  action: ImportFlowAction<R>
): ImportFlowState<R> {
  switch (action.type) {
    case 'file-chosen':
      // 읽는 중·추가 중에는 다른 파일로 바꿀 수 없다(닫기·취소로 reset해야 한다)
      if (state.step === 'reading' || state.step === 'applying') return state
      return { step: 'reading', fileName: action.fileName, result: null, error: null }
    case 'read-succeeded':
      if (state.step !== 'reading') return state
      return { ...state, step: 'result', result: action.result, error: null }
    case 'read-failed':
      if (state.step !== 'reading') return state
      return {
        ...state,
        step: 'error',
        result: null,
        error: { kind: 'read', message: action.message },
      }
    case 'apply-started': {
      const canResume = state.step === 'error' && state.error?.kind === 'apply'
      if (state.step !== 'result' && !canResume) return state
      return { ...state, step: 'applying', error: null }
    }
    case 'apply-succeeded':
      if (state.step !== 'applying') return state
      return { ...state, step: 'done' }
    case 'apply-failed':
      if (state.step !== 'applying') return state
      return { ...state, step: 'error', error: { kind: 'apply', message: action.message } }
    case 'reset':
      return createImportFlowState<R>()
  }
}

const EXCEL_EXTENSIONS = ['.xlsx', '.xls']

export function isExcelFileName(name: string): boolean {
  const lower = name.toLowerCase()
  return EXCEL_EXTENSIONS.some((ext) => lower.endsWith(ext))
}
