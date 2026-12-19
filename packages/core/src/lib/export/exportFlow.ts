/**
 * 내보내기 시트·모달 공용 단계 상태 기계 (순수 함수)
 *
 * ready → exporting → saved | empty | error
 * - 거래 내보내기: ready = 기간 고르는 중, exporting = n/m개월 가져오는 중
 * - 자산 내보내기: ready = "자산 n개를 저장해요" 확인
 * error에서 retry하면 exporting으로 돌아간다(이미 가져온 월은 훅이 유지)
 */

export type ExportStep = 'ready' | 'exporting' | 'saved' | 'empty' | 'error'

export interface ExportFlowState {
  step: ExportStep
  /** saved일 때 저장한 파일 이름 */
  filename: string | null
  /** error일 때 안내(내용 없는 일반 문구) */
  errorMessage: string | null
}

export type ExportFlowAction =
  | { type: 'start' }
  | { type: 'saved'; filename: string }
  | { type: 'empty' }
  | { type: 'failed'; message: string }
  | { type: 'cancel' }
  | { type: 'back-to-ready' }

export const initialExportFlowState: ExportFlowState = {
  step: 'ready',
  filename: null,
  errorMessage: null,
}

export function exportFlowReducer(
  state: ExportFlowState,
  action: ExportFlowAction
): ExportFlowState {
  switch (action.type) {
    case 'start':
      // 이미 가져오는 중이면 두 번 시작하지 않는다
      if (state.step === 'exporting' || state.step === 'saved') return state
      return { step: 'exporting', filename: null, errorMessage: null }
    case 'saved':
      if (state.step !== 'exporting') return state
      return { step: 'saved', filename: action.filename, errorMessage: null }
    case 'empty':
      if (state.step !== 'exporting') return state
      return { step: 'empty', filename: null, errorMessage: null }
    case 'failed':
      if (state.step !== 'exporting') return state
      return { step: 'error', filename: null, errorMessage: action.message }
    case 'cancel':
      if (state.step !== 'exporting') return state
      return initialExportFlowState
    case 'back-to-ready':
      return initialExportFlowState
  }
}
