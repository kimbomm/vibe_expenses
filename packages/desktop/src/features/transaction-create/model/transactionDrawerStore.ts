import { create } from 'zustand'
import type { Transaction } from '@vibe/core/types'

/**
 * 거래 입력 드로어를 여는 요청. 셸 어디서든(단축키, 목록 버튼, 주소 이동) 같은 방법으로 연다.
 * 거래 값(복호화된 금액·내역)은 메모리의 이 요청에만 있고 라우터 상태·localStorage에 넣지 않는다
 */
export interface TransactionDrawerRequest {
  ledgerId: string
  /** 있으면 수정 */
  transaction?: Transaction
  /** 있으면 이 거래 값을 미리 채운 새 거래(복사) */
  template?: Transaction
  /** 새 거래의 기본 날짜(없으면 오늘) */
  date?: Date
  /** 저장이 끝난 뒤 저장한 거래의 날짜로 부른다(목록이 그 달로 이동하는 데 쓴다) */
  onSaved?: (date: Date) => void
  /** 수정 중이던 거래를 삭제한 뒤 부른다 */
  onDeleted?: () => void
}

interface TransactionDrawerState {
  request: (TransactionDrawerRequest & { key: number }) | null
  open: (request: TransactionDrawerRequest) => void
  close: () => void
}

let nextKey = 1

export const useTransactionDrawerStore = create<TransactionDrawerState>((set) => ({
  request: null,
  open: (request) => set({ request: { ...request, key: nextKey++ } }),
  close: () => set({ request: null }),
}))

export function openTransactionDrawer(request: TransactionDrawerRequest) {
  useTransactionDrawerStore.getState().open(request)
}
